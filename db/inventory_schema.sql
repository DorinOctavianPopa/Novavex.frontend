-- =============================================================================
-- Novavex ERP — Inventory Asset Registry (PostgreSQL)
-- =============================================================================
-- Extends db/auth_schema.sql and db/user_management_schema.sql (run those
-- first) with the inventory asset-registry module implemented in:
--   src/features/inventory (api/assetsApi.ts, pages/AssetRegistryPage.tsx),
--   src/services/accessPolicies.ts (inventoryReadPolicy / inventoryWritePolicy)
--
-- Model summary:
--   - assets are scoped to an organization, with a unique inventory number
--     among active rows. The additional fields correspond to Registru.
--   - Asset IDs are generated bigint identities. Existing UUID-based inventory
--     schemas are not migrated; the script rejects them without modifying data.
--   - Existing classification, status, acquisition_date and acquisition_value
--     are retained unchanged; no accounting-state or date mapping is assumed.
--     New Registru fields are nullable and are not backfilled automatically.
--   - The obsolete unit_code column is dropped, including existing values;
--     organization_id is the asset's organization link.
--   - Clasificare rows are seeded as asset_classifications; classification_id
--     references them. Other workbook lookup IDs remain external codes.
--   - Deletion is soft (is_active = false) so audit history and inventory
--     numbers of disposed assets remain traceable; the asset_registry view
--     exposes only active rows.
--   - All mutations should be audit-logged in asset_audit_log.
--   - Backend endpoints expected by src/features/inventory/api/assetsApi.ts:
--       GET    /api/inventory/assets           (search, classificationId,
--                                               stateId, page, pageSize)
--       POST   /api/inventory/assets
--       PUT    /api/inventory/assets/{id}
--       DELETE /api/inventory/assets/{id}
--   - Authorization reuses the inventory:read / inventory:write scopes
--     already seeded by db/auth_schema.sql.
--
-- Target: PostgreSQL 14+. Idempotent: safe to re-run.
-- =============================================================================

BEGIN;

-- -----------------------------------------------------------------------------
-- 1. Enums
-- -----------------------------------------------------------------------------
DO $$
BEGIN
  CREATE TYPE asset_classification AS ENUM ('fixed_asset', 'inventory_object');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END;
$$;

DO $$
BEGIN
  CREATE TYPE asset_status AS ENUM ('in_stock', 'in_use', 'under_repair', 'disposed');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END;
$$;

-- -----------------------------------------------------------------------------
-- 2. Workbook classification lookup
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS asset_classifications (
  id                    integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  grupa                 integer NOT NULL,
  subgrupa              integer NOT NULL,
  clasa                 integer NOT NULL,
  subclasa              integer NOT NULL,
  familia               text,
  depreciation_min      integer,
  depreciation_max      integer,
  fixed_asset_account   text,
  depreciation_account  text,
  name                  text,
  code                  text
);

-- Convert legacy text IDs without changing their values or dropping other dependencies.
DO $$
DECLARE
  classification_type regtype;
  asset_classification_type regtype;
  restore_foreign_key boolean := false;
  foreign_key_validated boolean := false;
BEGIN
  LOCK TABLE asset_classifications IN ACCESS EXCLUSIVE MODE;
  SELECT atttypid::regtype INTO classification_type FROM pg_attribute
    WHERE attrelid = 'asset_classifications'::regclass AND attname = 'id' AND NOT attisdropped;
  IF to_regclass('assets') IS NOT NULL THEN
    LOCK TABLE assets IN ACCESS EXCLUSIVE MODE;
    SELECT atttypid::regtype INTO asset_classification_type FROM pg_attribute
      WHERE attrelid = 'assets'::regclass AND attname = 'classification_id' AND NOT attisdropped;
  END IF;

  IF classification_type NOT IN ('text'::regtype, 'integer'::regtype)
     OR (asset_classification_type IS NOT NULL AND asset_classification_type NOT IN ('text'::regtype, 'integer'::regtype)) THEN
    RAISE EXCEPTION 'Classification IDs must be text or integer before migration.';
  END IF;
  IF classification_type = 'text'::regtype AND EXISTS (
    SELECT 1 FROM asset_classifications
    WHERE CASE WHEN id::text ~ '^(0|-?[1-9][0-9]{0,9})$' THEN id::numeric NOT BETWEEN -2147483648 AND 2147483647 ELSE true END
  ) THEN
    RAISE EXCEPTION 'asset_classifications.id contains values that cannot be preserved as integer IDs. Reconcile them before migration.';
  END IF;
  IF asset_classification_type = 'text'::regtype THEN
    IF EXISTS (
      SELECT 1 FROM assets WHERE classification_id IS NOT NULL
        AND CASE WHEN classification_id ~ '^(0|-?[1-9][0-9]{0,9})$'
          THEN classification_id::numeric NOT BETWEEN -2147483648 AND 2147483647 ELSE true END
    ) THEN
      RAISE EXCEPTION 'assets.classification_id contains values that cannot be preserved as integer IDs. Reconcile them before migration.';
    END IF;
  END IF;

  IF classification_type = 'text'::regtype OR asset_classification_type = 'text'::regtype THEN
    IF to_regclass('assets') IS NOT NULL THEN
      SELECT true, convalidated INTO restore_foreign_key, foreign_key_validated FROM pg_constraint
        WHERE conrelid = 'assets'::regclass AND conname = 'fk_assets_classification_id';
      IF COALESCE(restore_foreign_key, false) THEN
        ALTER TABLE assets DROP CONSTRAINT fk_assets_classification_id;
      END IF;
    END IF;
    IF asset_classification_type = 'text'::regtype THEN
      IF EXISTS (SELECT 1 FROM pg_attribute WHERE attrelid = to_regclass('asset_registry')
        AND attname = 'classification_id' AND NOT attisdropped) THEN
        DROP VIEW asset_registry;
      END IF;
      ALTER TABLE assets ALTER COLUMN classification_id TYPE integer USING classification_id::integer;
    END IF;
    IF classification_type = 'text'::regtype THEN
      ALTER TABLE asset_classifications ALTER COLUMN id TYPE integer USING id::integer;
      ALTER TABLE asset_classifications ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY;
    END IF;
    IF COALESCE(restore_foreign_key, false) THEN
      ALTER TABLE assets ADD CONSTRAINT fk_assets_classification_id
        FOREIGN KEY (classification_id) REFERENCES asset_classifications (id) ON DELETE RESTRICT NOT VALID;
      IF foreign_key_validated THEN
        ALTER TABLE assets VALIDATE CONSTRAINT fk_assets_classification_id;
      END IF;
    END IF;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_attribute a JOIN pg_constraint c ON c.conrelid = a.attrelid
    AND c.contype = 'p' AND c.conkey = ARRAY[a.attnum]
    WHERE a.attrelid = 'asset_classifications'::regclass AND a.attname = 'id'
      AND a.atttypid = 'integer'::regtype AND a.attidentity = 'a' AND NOT a.attisdropped) THEN
    RAISE EXCEPTION 'asset_classifications.id must be an integer GENERATED ALWAYS AS IDENTITY primary key.';
  END IF;
END;
$$;

-- BEGIN CLASIFICARE SEED
INSERT INTO asset_classifications
  (id, grupa, subgrupa, clasa, subclasa, familia, depreciation_min, depreciation_max,
   fixed_asset_account, depreciation_account, name, code)
OVERRIDING SYSTEM VALUE
VALUES
  (1, '1', '0', '0', '0', 'NULL', '0', '0', '212', '280', 'Constructii', '1'),
  (2, '1', '1', '0', '0', 'NULL', '0', '0', '212', '280', 'Constructii industriale', '1.1'),
  (3, '1', '1', '1', '0', 'NULL', '40', '60', '212', NULL, 'Cladiri industriale in afara de cladirile din:', '1.1.1'),
  (4, '1', '1', '1', '1', 'NULL', '28', '42', '212', NULL, '- ind. alimentara, ind. materialelor de contstructii industria metalurgica si industria siderurgica', '1.1.1.1'),
  (5, '1', '1', '1', '2', 'NULL', '24', '36', '212', NULL, '- industria chimica;', '1.1.1.2'),
  (6, '1', '1', '2', '0', 'NULL', '16', '24', '212', NULL, 'Constructii usoare cu structuri metalice (hale de productie, hale de montaj, etc.) in afara de:', '1.1.2'),
  (7, '1', '1', '2', '1', 'NULL', '8', '12', '212', NULL, '- baraci, soproane etc.;', '1.1.2.1'),
  (8, '1', '1', '3', '0', 'NULL', '40', '60', '212', NULL, 'Centrale hidroelectrice, statii si posturi de transformare, statii de conexiune, in afara de:', '1.1.3'),
  (9, '1', '1', '3', '1', 'NULL', '32', '48', '212', NULL, '- constructii speciale metalice;', '1.1.3.1'),
  (10, '1', '1', '3', '2', 'NULL', '24', '36', '212', NULL, '- constructii speciale din beton;', '1.1.3.2'),
  (11, '1', '1', '4', '0', 'NULL', '32', '48', '212', NULL, 'Centrale termoelectrice si nuclearo-electrice, in afara de:', '1.1.4'),
  (12, '1', '1', '4', '1', 'NULL', '24', '36', '212', NULL, '- cladirea reactorului;', '1.1.4.1'),
  (13, '1', '1', '5', '0', 'NULL', '24', '36', '212', NULL, 'Piste si platforme:', '1.1.5'),
  (14, '1', '1', '5', '1', 'NULL', '24', '36', '212', NULL, '- din beton;', '1.1.5.1'),
  (15, '1', '1', '5', '2', 'NULL', '16', '24', '212', NULL, '- din balast, macadam;', '1.1.5.2'),
  (16, '1', '1', '6', '0', 'NULL', '0', '0', '212', NULL, 'Sonde de de titei, gaze, sare si platforme marine de foraj si extractie', '1.1.6'),
  (17, '1', '1', '6', '1', 'NULL', '8', '12', '212', NULL, '- sonde de titei, gaze si sare;', '1.1.6.1'),
  (18, '1', '1', '6', '2', 'NULL', '24', '36', '212', NULL, '- platforme marine de foraj si extractie;', '1.1.6.2'),
  (19, '1', '1', '7', '0', 'NULL', '24', '36', '212', NULL, 'Turnuri de extractie miniera.', '1.1.7'),
  (20, '1', '1', '8', '0', 'NULL', '20', '30', '212', NULL, 'Puturi de mina, galerii, planuri inclinate si rampe de put', '1.1.8'),
  (21, '1', '1', '9', '0', 'NULL', '24', '36', '212', NULL, 'Structuri de sustinere, estacade si culoare pentru transportoare cu banda.', '1.1.9'),
  (22, '1', '1', '10', '0', 'NULL', '25', '35', '212', NULL, 'Rampe de incarcare-descarcare.', '1.1.10'),
  (23, '1', '1', '11', '0', 'NULL', '20', '30', '212', NULL, 'Constructii miniere subterane: pt. personal; gari si remize; statii de pompare; statii de compresoare; canale pentru aeraj; buncare; suitori; coborat', '1.1.11'),
  (24, '1', '1', '12', '0', 'NULL', '24', '36', '212', NULL, 'Cosuri de fum si turnuri de racire.', '1.1.12'),
  (25, '1', '1', '13', '0', 'NULL', '12', '48', '212', NULL, 'Iazuri pt. decantarea sterilului.', '1.1.13'),
  (26, '1', '1', '14', '0', 'NULL', '28', '42', '212', NULL, 'Camere de fum, de desprafuire, de uscare.', '1.1.14'),
  (27, '1', '1', '15', '0', 'NULL', '8', '12', '212', NULL, 'Lucrari de constructii de decoperta pt. exploatari miniere', '1.1.15'),
  (28, '1', '1', '16', '0', 'NULL', '12', '18', '212', NULL, 'Poliane de incercari experimentale in aer liber sau in incaperi inchise', '1.1.16'),
  (29, '1', '1', '17', '0', 'NULL', '24', '36', '212', NULL, 'Alte constructii industriale neregasite in cadrul subgrupei 1.1', '1.1.17'),
  (30, '1', '2', '0', '0', 'NULL', '0', '0', '212', NULL, 'Constructii agricole', '1.2.0'),
  (31, '1', '2', '1', '0', 'NULL', '24', '36', '212', NULL, 'Cladiri agrozootehnice.', '1.2.1'),
  (32, '1', '2', '2', '0', 'NULL', '8', '12', '212', NULL, 'Constructii agricole usoare (baraci, magazii, soproane, cabane)', '1.2.2'),
  (33, '1', '2', '3', '0', 'NULL', '16', '24', '212', NULL, 'Depozite de ingrasaminte minerale sau naturale (constructii de compostare)', '1.2.3'),
  (34, '1', '2', '4', '0', 'NULL', '24', '36', '212', NULL, 'Silozuri pt. furaje.', '1.2.4'),
  (35, '1', '2', '5', '0', 'NULL', '28', '42', '212', NULL, 'Silozuri pt. depozitarea si conservarea cerealelor', '1.2.5'),
  (36, '1', '2', '6', '0', 'NULL', '20', '30', '212', NULL, 'Patule pt. depozitarea porumbului.', '1.2.6'),
  (37, '1', '2', '7', '0', 'NULL', '20', '30', '212', NULL, 'Constructii pt. cresterea animalelor si pasarilor, padocuri', '1.2.7'),
  (38, '1', '2', '8', '0', 'NULL', '24', '36', '212', NULL, 'Helestee, iazuri, bazine; ecluze si ascensoare; baraje; jgheaburi etc., pt. piscicultura', '1.2.8'),
  (39, '1', '2', '9', '0', 'NULL', '32', '48', '212', NULL, 'Terase pe arabil, plantatii pomicole si viticole.', '1.2.9'),
  (40, '1', '2', '10', '0', 'NULL', '0', '0', '212', NULL, 'Sere, solarii, rasadnite si ciupercarii:', '1.2.10'),
  (41, '1', '2', '10', '1', 'NULL', '16', '24', '212', NULL, '- din zidarie, beton, metal sau lemn si sticla;', '1.2.10.1'),
  (42, '1', '2', '10', '2', 'NULL', '2', '4', '212', NULL, '#NAME?', '1.2.10.2'),
  (43, '1', '2', '11', '0', 'NULL', '16', '24', '212', NULL, 'Alte constructii industriale neregasite in cadrul subgrupei 1.2.', '1.2.11'),
  (44, '1', '3', '0', '0', 'NULL', '0', '0', '212', NULL, 'Constructii pt. transporturi posta si telecomunicatii', '1.3.0'),
  (45, '1', '3', '1', '0', 'NULL', '32', '48', '212', NULL, 'Cladiri pt. transporturi: autogari, gari, statii pt. metrou, aeroporturi, porturi, hangare, depouri, garaje, ateliere, in afara de:', '1.3.1'),
  (46, '1', '3', '1', '1', 'NULL', '16', '24', '212', NULL, '- cladiri usoare cu structura metalica;', '1.3.1.1'),
  (47, '1', '3', '2', '0', 'NULL', '40', '60', '212', NULL, 'Infrastructura pt. transportul feroviar cu:', '1.3.2'),
  (48, '1', '3', '2', '1', 'NULL', '40', '60', '212', NULL, '- ecartament normal si larg;', '1.3.2.1'),
  (49, '1', '3', '2', '2', 'NULL', '32', '48', '212', NULL, '- ecartament normal pentru metrou;', '1.3.2.2'),
  (50, '1', '3', '2', '3', 'NULL', '28', '42', '212', NULL, '- ecartament ingust, inclusiv forestier;', '1.3.2.3'),
  (51, '1', '3', '2', '4', 'NULL', '12', '18', '212', NULL, '- ecartament ingust minier;', '1.3.2.4'),
  (52, '1', '3', '3', '0', 'NULL', '24', '36', '212', NULL, 'Infrastructuri si statii de tramvaie.', '1.3.3'),
  (53, '1', '3', '4', '0', 'NULL', '0', '0', '212', NULL, 'Retele electrice de contact pentru tractiune electrica:', '1.3.4'),
  (54, '1', '3', '4', '1', 'NULL', '24', '36', '212', NULL, '- pt. linii de cale ferata;', '1.3.4.1'),
  (55, '1', '3', '4', '2', 'NULL', '20', '30', '212', NULL, '- pt. linii de tramvaie si troleibuze;', '1.3.4.2'),
  (56, '1', '3', '4', '3', 'NULL', '12', '18', '212', NULL, '- pt. linii de cale ferata miniera;', '1.3.4.3'),
  (57, '1', '3', '5', '0', 'NULL', '24', '36', '212', NULL, 'Constructii pt. transport feroviar: persoane; tredescarcare; pentru alimentare si revizie locomotive; canale de coborat osii; fundatii de placi turna', '1.3.5'),
  (58, '1', '3', '6', '0', 'NULL', '4', '6', '212', NULL, 'Aparate de cale.', '1.3.6'),
  (59, '1', '3', '7', '0', 'NULL', '0', '0', '212', NULL, 'Infrastructuri drumuri (publice, industriale, agricole), alei, strazi si autostrazi, cu toate accesoriile necesare (trotuare, borne, parcaje,parapete', '1.3.7'),
  (60, '1', '3', '7', '1', 'NULL', '16', '24', '212', NULL, '- cu imbracaminete din balast, pamant stabilizat sau macadam.', '1.3.7.1'),
  (61, '1', '3', '7', '2', 'NULL', '20', '30', '212', NULL, '#NAME?', '1.3.7.2'),
  (62, '1', '3', '7', '3', 'NULL', '28', '42', '212', NULL, '- cu imbracaminte din beton de ciment;', '1.3.7.3'),
  (63, '1', '3', '7', '4', 'NULL', '24', '36', '212', NULL, '- infrastructura drumuri forestiere;', '1.3.7.4'),
  (64, '1', '3', '8', '0', 'NULL', '32', '48', '212', NULL, 'Piste pentru aeroporturi si platforme de stationare pt. avione si autovehicule. Constructii aeroportuare', '1.3.8'),
  (65, '1', '3', '9', '0', 'NULL', '40', '60', '212', NULL, 'Cheiuri, estacade si docuri pt. nave.', '1.3.9'),
  (66, '1', '3', '10', '0', 'NULL', '0', '0', '212', NULL, 'Cale pentru montarea si lansarea navelor:', '1.3.10'),
  (67, '1', '3', '10', '1', 'NULL', '12', '18', '212', NULL, '- file din lemn;', '1.3.10.1'),
  (68, '1', '3', '10', '2', 'NULL', '32', '48', '212', NULL, '- file din beton, beton armat;', '1.3.10.2'),
  (69, '1', '3', '11', '0', 'NULL', '40', '60', '212', NULL, 'Canale pt. navigatie.', '1.3.11'),
  (70, '1', '3', '12', '0', 'NULL', '24', '36', '212', NULL, 'Constructii accesorii pt. trasport rutier, aerian, naval.', '1.3.12'),
  (71, '1', '3', '13', '0', 'NULL', '0', '0', '212', NULL, 'Linii de funiculare pentru exploatarile miniere si industriale', '1.3.13'),
  (72, '1', '3', '13', '1', 'NULL', '12', '18', '212', NULL, '- pe stalpi din lemn;', '1.3.13.1'),
  (73, '1', '3', '13', '2', 'NULL', '24', '36', '212', NULL, '- pe stalpi din metal sau beton armat;', '1.3.13.2'),
  (74, '1', '3', '14', '0', 'NULL', '0', '0', '212', NULL, 'Linii funiculare pt. personal; statii si constructii de protectie', '1.3.14'),
  (75, '1', '3', '14', '1', 'NULL', '20', '30', '212', NULL, '- cu telecabine, telendole sau teleschiuri;', '1.3.14.1'),
  (76, '1', '3', '14', '2', 'NULL', '9', '15', '212', NULL, '- multilifturi pt. schi;', '1.3.14.2'),
  (77, '1', '3', '15', '0', 'NULL', '4', '6', '212', NULL, 'Linii funiculare forestiere de tip usor.', '1.3.15'),
  (78, '1', '3', '16', '0', 'NULL', '24', '36', '212', NULL, 'Planuri inclinate supraterane.', '1.3.16'),
  (79, '1', '3', '17', '0', 'NULL', '0', '0', '212', NULL, 'Poduri, podete, pasarele si viaducte pt. transporturi feroviare si rutiere; viaducte:', '1.3.17'),
  (80, '1', '3', '17', '1', 'NULL', '8', '12', '212', NULL, '- din lemn;', '1.3.17.1'),
  (81, '1', '3', '17', '2', 'NULL', '32', '48', '212', NULL, '- din zidarie, beton armat sau metal;', '1.3.17.2'),
  (82, '1', '3', '18', '0', 'NULL', '40', '60', '212', NULL, 'Tunele.', '1.3.18'),
  (83, '1', '3', '19', '0', 'NULL', '36', '54', '212', NULL, 'Cladiri pt. posta, telecomunicatii, centrale telefonice, statii de emisie radio, studiouri pt. radio, televiziune, etc.', '1.3.19'),
  (84, '1', '3', '20', '0', 'NULL', '9', '15', '212', NULL, 'Linii de cabluri aeriene de telecomunicatii (stalpi, circuite, cabluri, traverse, console, etc.)', '1.3.20'),
  (85, '1', '3', '21', '0', 'NULL', '16', '24', '212', NULL, 'Retele de canalizatii subterane de comunicatii urbane si interurbane, in afara de:', '1.3.21'),
  (86, '1', '3', '21', '1', 'NULL', '8', '12', '212', NULL, '#NAME?', '1.3.21.1'),
  (87, '1', '3', '22', '0', 'NULL', '9', '15', '212', NULL, 'Platforme, turnuri si piloni metalici pt. antene de radiotelefonie, telefonie mobila, radio si TV', '1.3.22'),
  (88, '1', '3', '23', '0', 'NULL', '4', '6', '212', NULL, 'Cabine telefonice.', '1.3.23'),
  (89, '1', '3', '24', '0', 'NULL', '8', '12', '212', NULL, 'Constructii usoare pt. transporturi si telecomunicatii (baraci, magazii, soproane, cabane).', '1.3.24'),
  (90, '1', '3', '25', '0', 'NULL', '20', '30', '212', NULL, 'Alte constructii pentru transporturi, posta si telecomunicatii neregasite in cadrul subgrupei 1.3.', '1.3.25'),
  (91, '1', '4', '0', '0', 'NULL', '0', '0', '212', NULL, 'Constructii hidrotehnice', '91.1.4.0'),
  (92, '1', '4', '1', '0', 'NULL', '40', '60', '212', NULL, 'Baraje si constructii accesorii, baraje (ecluze, deversoare, porturi si fronturi de asteptare, disipatoare de energie, liri de fund, canale de deriva', '1.4.1'),
  (93, '1', '4', '2', '0', 'NULL', '0', '0', '212', NULL, 'Diguri (de aparare; de compartimente; de dirijare a curentilor), consolidari de maluri, praguri; pinteni; anrocamente si casoaie; cleonaje:', '1.4.2'),
  (94, '1', '4', '2', '1', 'NULL', '16', '24', '212', NULL, '- din fascine; lemn cu bolovan sau piatra;', '1.4.2.1'),
  (95, '1', '4', '2', '2', 'NULL', '24', '36', '212', NULL, '#NAME?', '1.4.2.2'),
  (96, '1', '4', '3', '0', 'NULL', '40', '60', '212', NULL, 'Canale de aductiune.', '1.4.3'),
  (97, '1', '4', '4', '0', 'NULL', '24', '36', '212', NULL, 'Pereuri.', '1.4.4'),
  (98, '1', '4', '5', '0', 'NULL', '32', '48', '212', NULL, 'Constructii hidrotehnice, hidrometrice, hidrometeorologice, oceanografice, platforme meteorologice; in afara.', '1.4.5'),
  (99, '1', '4', '5', '1', 'NULL', '8', '12', '212', NULL, '- constructii usoare;', '1.4.5.1'),
  (100, '1', '4', '6', '0', 'NULL', '40', '60', '212', NULL, 'Lacuri artificiale de acumulare.', '1.4.6'),
  (101, '1', '4', '7', '0', 'NULL', '24', '36', '212', NULL, 'Alte constructii hidrotehnice neregasite in cadrul subgrupei 1.4', '1.4.7'),
  (102, '1', '5', '0', '0', 'NULL', '0', '0', '212', NULL, 'Constructii pentru afaceri, comert, depozitare.', '1.5.0'),
  (103, '1', '5', '1', '0', 'NULL', '40', '60', '212', NULL, 'Centre de afaceri.', '1.5.1'),
  (104, '1', '5', '2', '0', 'NULL', '32', '48', '212', NULL, 'Cladiri comerciale pt. depozitare-comercializare si distributie magazine', '1.5.2'),
  (105, '1', '5', '3', '0', 'NULL', '24', '36', '212', NULL, 'Constructii pt. depozitarea marfurilor de larg consum, a marfurilor industriale, a materialelor de constructii si a produselor agricole', '1.5.3'),
  (106, '1', '5', '4', '0', 'NULL', '20', '30', '212', NULL, 'Constructii pt. depozitarea si comercializare produselor petrolifere (benzinarii, etc.)', '1.5.4'),
  (107, '1', '5', '5', '0', 'NULL', '20', '30', '212', NULL, 'Constructii pt. depozitarea explozibililor, carburantilor si lubrifiantilor.', '1.5.5'),
  (108, '1', '5', '6', '0', 'NULL', '20', '30', '212', NULL, 'Silozuri pt. agregate minerale, minereuri, carbuni, materiale pulverulente (ciment, var, ipsos), etc.', '1.5.6'),
  (109, '1', '5', '7', '0', 'NULL', '20', '30', '212', NULL, 'Rezervoare si bazine pt. depozitare, in afara de:', '1.5.7'),
  (110, '1', '5', '7', '1', 'NULL', '32', '48', '212', NULL, '#NAME?', '1.5.7.1'),
  (111, '1', '5', '8', '0', 'NULL', '20', '30', '212', NULL, 'Depozite fririfice pt. alimente. Ghetarii.', '1.5.8'),
  (112, '1', '5', '9', '0', 'NULL', '20', '30', '212', NULL, 'Platforme pt. depozitare si activitati comerciale.', '1.5.9'),
  (113, '1', '5', '10', '0', 'NULL', '24', '36', '212', NULL, 'Tancuri, rezervoare, bidoane si butoaie pt. depozitarea bauturilor.', '1.5.10'),
  (114, '1', '5', '11', '0', 'NULL', '20', '30', '212', NULL, 'Rampe de incarcare.', '1.5.11'),
  (115, '1', '5', '12', '0', 'NULL', '8', '12', '212', NULL, 'Constructii usoare pt. afaceri, comert, depozitare (baraci, magazii, soproane, etc.)', '1.5.12'),
  (116, '1', '5', '13', '0', 'NULL', '20', '30', '212', NULL, 'Camere de tezaur pt. depozitarea valorilor si datelor.', '1.5.13'),
  (117, '1', '5', '14', '0', 'NULL', '16', '24', '212', NULL, 'Alte constructii pt. afaceri, comert, depozitare neregasite in cadrul subgrupei 1.5.', '1.5.14'),
  (118, '1', '6', '0', '0', 'NULL', '0', '0', '212', NULL, 'Constructii de locuinte si social-culturale.', '1.6.0'),
  (119, '1', '6', '1', '0', 'NULL', '40', '60', '212', NULL, 'Cladiri de locuit, hoteluri si camine, in afara de', '1.6.1.0'),
  (120, '1', '6', '1', '1', 'NULL', '32', '48', '212', NULL, '- cladiri pt. locuinte sociale, moteluri si camine amplasate in centre industriale. WC publice.', '1.6.1.1'),
  (121, '1', '6', '2', '1', 'NULL', '28', '42', '212', NULL, '- case de sanatate, bai publice si baze de tratament', '121.1.6.2'),
  (122, '1', '6', '2', '1', 'NULL', '28', '42', '212', NULL, '- case de sanatate, bai publice si baze de tratament', '1.6.2.1'),
  (123, '1', '6', '3', '0', 'NULL', '0', '0', '212', NULL, 'Imprejmuiri din:', '1.6.3.0'),
  (124, '1', '6', '3', '1', 'NULL', '8', '12', '212', NULL, '- lemn;', '1.6.3.1'),
  (125, '1', '6', '3', '2', 'NULL', '20', '30', '212', NULL, '- zidarie, beton armat, metal;', '1.6.3.2'),
  (126, '1', '6', '4', '0', 'NULL', '40', '60', '212', NULL, 'Cladiri administrative.', '1.6.4'),
  (127, '1', '6', '5', '0', 'NULL', '24', '36', '212', NULL, 'Constructii pentru centrale termice si puncte termice', '1.6.5'),
  (128, '1', '6', '6', '0', 'NULL', '6', '10', '212', NULL, 'Constructii suport pt. panouri de afisare si publicitate', '1.6.6'),
  (129, '1', '6', '7', '0', 'NULL', '9', '15', '212', NULL, 'Constructii pt. turnuri de ceas, turnuri de paza si alte amenajari asemanatoare', '1.6.7'),
  (130, '1', '6', '8', '0', 'NULL', '20', '30', '212', NULL, 'Alte constructii de locuinte si social-culturale neregasite in cadrul subgrupei 1.6.', '1.6.8'),
  (131, '1', '7', '0', '0', 'NULL', '0', '0', '212', NULL, 'Constructii pt. transportul energiei electrice.', '1.7'),
  (132, '1', '7', '1', '0', 'NULL', '0', '0', '212', NULL, 'Retele de alimentare, de iluminat si linii de transport a energiei electrice:', '1.7.1'),
  (133, '1', '7', '1', '1', 'NULL', '9', '15', '212', NULL, '- aeriene pe stalpi de lemn;', '1.7.1.1'),
  (134, '1', '7', '1', '2', 'NULL', '32', '48', '212', NULL, '- aeriene pe stalpi metalici sau din beton armat;', '1.7.1.2'),
  (135, '1', '7', '1', '3', 'NULL', '12', '18', '212', NULL, '- subterane;', '1.7.1.3'),
  (136, '1', '7', '2', '0', 'NULL', '0', '0', '212', NULL, 'Instalatii electrice de forta:', '1.7.2'),
  (137, '1', '7', '2', '1', 'NULL', '9', '15', '212', NULL, '- aeriene sau aparente;', '1.7.2.1'),
  (138, '1', '7', '2', '2', 'NULL', '9', '15', '212', NULL, '- ingropate;', '1.7.2.2'),
  (139, '1', '7', '2', '3', 'NULL', '24', '36', '212', NULL, '- in tub, canal sau tunel de protectie;', '1.7.2.3'),
  (140, '1', '7', '3', '0', 'NULL', '16', '24', '212', NULL, 'Alte constructii pt. transportul energiei electrice neregasite in cadrul grupei 1.7', '1.7.3'),
  (141, '1', '8', '0', '0', 'NULL', '0', '0', '212', NULL, 'Constructii pt. alimentarea cu apa, canalizare si imbunatatiri funciare', '1.8.0'),
  (142, '1', '8', '1', '0', 'NULL', '24', '36', '212', NULL, 'Puturi sapate sau forate.', '1.8.1'),
  (143, '1', '8', '2', '0', 'NULL', '24', '36', '212', NULL, 'Drenuri pt. alimentari cu apa.', '1.8.2'),
  (144, '1', '8', '3', '0', 'NULL', '32', '48', '212', NULL, 'Captari si prize de apa.', '1.8.3'),
  (145, '1', '8', '4', '0', 'NULL', '32', '48', '212', NULL, 'Canale pt. alimentarea cu apa si evacuarea apelor.', '1.8.4'),
  (146, '1', '8', '5', '0', 'NULL', '32', '48', '212', NULL, 'Galerii pt. alimentarea cu apa si evacuarea apelor', '1.8.5'),
  (147, '1', '8', '6', '0', 'NULL', '24', '36', '212', NULL, 'Conducte pt. alimentarea cu apa, inclusiv traversarile; retele de distributie. Galerii subterane pt. instalatii tehnico-edilitare', '1.8.6'),
  (148, '1', '8', '7', '0', 'NULL', '32', '48', '212', NULL, 'Conducte pt. canalizare, in afara de:', '1.8.7'),
  (149, '1', '8', '7', '1', 'NULL', '12', '18', '212', NULL, '- conducte tehnologice pt. ape acide;', '1.8.7.1'),
  (150, '1', '8', '9', '0', 'NULL', '32', '48', '212', NULL, 'Castele de apa.', '1.8.9'),
  (151, '1', '8', '9', '0', 'NULL', '32', '48', '212', NULL, 'Castele de apa.', '1.8.9'),
  (152, '1', '8', '10', '0', 'NULL', '16', '24', '212', NULL, 'Iazuri de depozitare; paturi de uscare a namolului; campuri de irigare si infiltrare, in afara de', '1.8.10'),
  (153, '1', '8', '10', '1', 'NULL', '24', '36', '212', NULL, '- canale de irigatii;', '1.8.10.1'),
  (154, '1', '8', '12', '0', 'NULL', '40', '60', '212', NULL, 'Rezervoare din beton armat pt. inmagazinarea apei.', '1.8.12'),
  (155, '1', '8', '12', '0', 'NULL', '32', '48', '212', NULL, 'Statii de pompare si separare a apei, in afara de:', '1.8.12'),
  (156, '1', '8', '12', '1', 'NULL', '16', '24', '212', NULL, '- statii de pompare plutitoare;', '1.8.12.1'),
  (157, '1', '8', '13', '0', 'NULL', '32', '48', '212', NULL, 'Constructii si instalatii tehnologice pt. alimentare cu apa si canalizare.', '1.8.13'),
  (158, '1', '8', '14', '0', 'NULL', '8', '12', '212', NULL, 'Constr. usoare (baraci, magazii, soproane etc.)', '1.8.14'),
  (159, '1', '8', '15', '0', 'NULL', '24', '36', '212', NULL, 'Alte constructii pt. alimentare cu apa, canalizare si imbunatatiri funciare neregasite in cadrul subgrupei 1.8', '1.8.15'),
  (160, '1', '9', '0', '0', 'NULL', '0', '0', '212', NULL, 'Constructii pt. transportul si distributia petrolului, gazelor, lichidelor industriale, aerului comprimat si pentru termoficare', '1.9'),
  (161, '1', '9', '1', '0', 'NULL', '20', '30', '212', NULL, 'Conducte magistrale pentru transportul produselor petrolifere, gazelor si a lichidelor industriale, inclusiv traversarile si instalatiile tehnologice', '1.9.1'),
  (162, '1', '9', '1', '1', 'NULL', '40', '60', '212', NULL, '#NAME?', '1.9.1.1'),
  (163, '1', '9', '2', '0', 'NULL', '0', '0', '212', NULL, 'Conducte de termoficare:', '1.9.2'),
  (164, '1', '9', '2', '1', 'NULL', '20', '30', '212', NULL, '- aeriene sau in canale de protectie vizitabile;', '1.9.2.1'),
  (165, '1', '9', '2', '2', 'NULL', '16', '24', '212', NULL, '- in canale nevizitabile;', '1.9.2.2'),
  (166, '1', '9', '3', '0', 'NULL', '12', '18', '212', NULL, 'Conducte, bransamente si instalatii tehnologice pt distributia gazelor,, produselor petroliere si a lichidelor industriale, apa sarata, din exterioru', '1.9.3'),
  (167, '1', '9', '4', '0', 'NULL', '16', '24', '212', NULL, 'Alte constructii pt. transportul si distributia petrolului, gazelor, lichidelor industriale, aerului comprimat si pentru termoficare, neregasite in c', '1.9.4'),
  (168, '1', '10', '0', '0', 'NULL', '24', '36', '212', NULL, 'Alte constructii neregasite in cadrul grupei 1.', '1.10'),
  (169, '2', '0', '0', '0', 'NULL', '0', '0', NULL, NULL, 'Instalatii tehnice, mijloace de transport, animale si plantatii', '2'),
  (170, '2', '1', '0', '0', 'NULL', '0', '0', '2130001', NULL, 'Echipamente tehnologice (masini, utilaje si instalatii de lucru)', '2.1'),
  (171, '2', '1', '1', '0', 'NULL', '0', '0', '2130001', NULL, 'Extractia si prepararea carbunilor si minereurilor metalifere si nemetalifere', '2.1.1'),
  (172, '2', '1', '1', '1', 'NULL', '5', '9', '2130001', NULL, 'Masini, utilaje si instalatii pt. constructia puturilor miniere si forare miniera. Masini de havat combine miniere si pluguri de carbune. Masini mult', '2.1.1.1'),
  (173, '2', '1', '1', '2', 'NULL', '3', '5', '2130001', NULL, 'Masini, utilaje si instalatii pt. sustinerea abatajelor si pentru taiere-prelucrare.', '2.1.1.2'),
  (174, '2', '1', '1', '3', 'NULL', '4', '8', '2130001', NULL, 'Masini de incarcare si utilaje pt. rambleiere.', '2.1.1.3'),
  (175, '2', '1', '1', '4', 'NULL', '8', '12', '2130001', NULL, 'Excavatoare cu rotor si instalatii de haldat. Masini, utilaje si instalatii de sfaramare si macinare.', '2.1.1.4'),
  (176, '2', '1', '1', '5', 'NULL', '6', '10', '2130001', NULL, 'Masini, utilaje si instalatii pt. clasare; pentru separare si concentrare (garvimetrica, magnetica, electrostatica). Masini, utilaje si instalatii pt', '2.1.1.5'),
  (177, '2', '1', '1', '6', 'NULL', '8', '12', '2130001', NULL, 'Masini, utilaje si instalatii pt. extragerea si prepararea metalelor pretioase. Masini de tabletat si brichetat sare. Masini si utilaje pentru briche', '2.1.1.6'),
  (178, '2', '1', '1', '7', 'NULL', '4', '8', '2130001', NULL, 'Masini de ascutit sfredele si masini de curatat nete', '2.1.1.7'),
  (179, '2', '1', '1', '8', 'NULL', '4', '6', '2130001', NULL, 'Alte echipamente tehnologice neregasite in cadrul clasei 2.1.1.', '2.1.1.8'),
  (180, '2', '1', '2', '0', 'NULL', '0', '0', '2130001', NULL, 'Prospectiuni geologice si geofizice, foraje si extractia titeiului si gazelor', '2.1.2'),
  (181, '2', '1', '2', '1', 'NULL', '7', '11', '2130001', NULL, 'Sondeze', '2.1.2.1'),
  (182, '2', '1', '2', '2', 'NULL', '5', '9', '2130001', NULL, 'Utilaje si instalatii pt. forajul sondelor de titei si gaze', '2.1.2.2'),
  (183, '2', '1', '2', '3', 'NULL', '8', '12', '2130001', NULL, 'Trepiede, turle metalice, geamblacuri, macarale,  trolii si mese rotative. Agregate de cimentare si fisurare. Masini, utilaje si instalatii pentru ex', '2.1.2.3'),
  (184, '2', '1', '2', '4', 'NULL', '4', '8', '2130001', NULL, 'Masini, utilaje si instalatii pt. carotaj, deviatii si perforari.', '2.1.2.4'),
  (185, '2', '1', '2', '5', 'NULL', '6', '10', '2130001', NULL, 'Alte echipamente tehnologice neregasite in cadrul clasei 2.1.2.', '2.1.2.5'),
  (186, '2', '1', '3', '0', 'NULL', '0', '0', '2130001', NULL, 'Masini, utilaje si instalatii pt. metalurgia feroasa, inclusiv laminarea si trefilarea metalelor', '2.1.3'),
  (187, '2', '1', '3', '1', 'NULL', '11', '17', '2130001', NULL, 'Mas., ut. si inst. pt. prod. de cocs metalurgic; pt. productia fontei de prima fuziune si a feroaliajelor. Masini, utilaje si instalatii pt. producti', '2.1.3.1'),
  (188, '2', '1', '3', '2', 'NULL', '12', '18', '2130001', NULL, 'Masini, utilaje si instalatii pt. produc. de otel.', '2.1.3.2'),
  (189, '2', '1', '3', '3', 'NULL', '9', '15', '2130001', NULL, 'Masini, utilaje si instalatii pt. productia de laminate. Masini, utilaje si instalatii pt. productia barelor, sarmelor si tevilor trase. Masini, util', '2.1.3.3'),
  (190, '2', '1', '3', '4', 'NULL', '9', '15', '2130001', NULL, 'Alte masini, utilaje si instalatii neregasite in cadrul clasei 2.1.3.', '2.1.3.4'),
  (191, '2', '1', '4', '0', 'NULL', '0', '0', '2130001', NULL, 'Masini, utilaje si instalatii pt. metalurgia neferoasa', '2.1.4'),
  (192, '2', '1', '4', '1', 'NULL', '11', '17', '2130001', NULL, 'Masini si instalatii pt. reducere, topire, distilare si turnare. Cuptoare pentru prerafinare; masini si instalatii pt. convertizare si rafinare.', '2.1.4.1'),
  (193, '2', '1', '4', '2', 'NULL', '9', '15', '2130001', NULL, 'Masini si instalatii pt. prelucrarea produselor, subproduselor si deseurilor din metalurgia neferoasa.', '2.1.4.2'),
  (194, '2', '1', '4', '3', 'NULL', '9', '15', '2130001', NULL, 'Alte masini, utilaje si instalatii neregasite in cadrul clasei 2.1.4.', '2.1.4.3'),
  (195, '2', '1', '5', '0', 'NULL', '0', '0', '2130001', NULL, 'Masini, utilaje si instalatii pt. constructii de m', '2.1.5'),
  (196, '2', '1', '5', '1', 'NULL', '9', '15', '2130001', NULL, 'Masini de alezat si frezat orizontale. Masini de rabotat cu masa mobila. Ciocane de forja. Prese de forja;  prese speciale si specializate; masini de', '2.1.5.1'),
  (197, '2', '1', '5', '1', '1', '12', '18', '2130001', NULL, 'Linii automate de formare-turnare.', '2.1.5.1.1'),
  (198, '2', '1', '5', '2', 'NULL', '8', '12', '2130001', NULL, ' - Strunguri: paralele; frontale si carusel; revolever, automate si semiautomate; specializate. Masini de frezat. Masini de rabotat cu cutit mobil (s', '2.1.5.2'),
  (199, '2', '1', '5', '3', 'NULL', '9', '15', '2130001', NULL, 'Masini specializate pt confectionat arcuri.', '2.1.5.3'),
  (200, '2', '1', '5', '4', 'NULL', '6', '10', '2130001', NULL, 'Masini, utilaje si instalatii specializate pt. confectionarea ceasurilor.', '2.1.5.4'),
  (201, '2', '1', '5', '5', 'NULL', '6', '10', '2130001', NULL, 'Masini, utilaje si instalatii pt. sudarea metalului.', '2.1.5.5'),
  (202, '2', '1', '5', '6', 'NULL', '5', '9', '2130001', NULL, 'Masini, utilaje si instalatii specifice pt. productia componentelor, produselor si sistemelor electronice (semiconductoatre, circuite imprimate, apar', '2.1.5.6'),
  (203, '2', '1', '5', '7', 'NULL', '2', '4', '2130001', NULL, 'Masini portabile de polizat, slefuit, taiat, gaurit etc..', '2.1.5.7'),
  (204, '2', '1', '5', '8', 'NULL', '8', '12', '2130001', NULL, 'Alte masini, utilaje si instalatii neregasite in cadrul clasei 2.1.5.', '2.1.5.8'),
  (205, '2', '1', '6', '0', 'NULL', '0', '0', '2130001', NULL, 'Masini, utilaje si instalatii pt. indus. chimica', '2.1.6'),
  (206, '2', '1', '6', '1', 'NULL', '0', '0', '2130001', NULL, 'Masini, utilaje si instalatii de uz general in', '2.1.6.1'),
  (207, '2', '1', '6', '1', '1', '0', '0', '2130001', NULL, 'Decantoare: Separatoare, vase florentine hidroci-', '2.1.6.1.1'),
  (208, '2', '1', '6', '1', '2', '0', '0', '2130001', NULL, 'Masini, utilaje si instalatii pt. procese de sepa-', '2.1.6.1.2'),
  (209, '2', '1', '6', '2', 'NULL', '0', '0', '2130001', NULL, 'Masini, utilaje si instalatii pt. specifice industriei chimice anorganice.', '2.1.6.2'),
  (210, '2', '1', '6', '2', '1', '8', '12', '2130001', NULL, 'Masini, utilaje si instalatii pt. specifice pt. producerea acidului sulfuric si a ingrasamintelor', '2.1.6.2.1'),
  (211, '2', '1', '6', '2', '2', '4', '8', '2130001', NULL, 'Masini, utilaje si instalatii specifice producerii', '2.1.6.2.2'),
  (212, '2', '1', '6', '3', 'NULL', '0', '0', '2130001', NULL, 'Masini, utilaje si instalatii specifice industriei', '2.1.6.3'),
  (213, '2', '1', '6', '3', '1', '9', '15', '2130001', NULL, 'Masini, utilaje si instalatii specifice producerii', '2.1.6.3.1'),
  (214, '2', '1', '6', '3', '2', '8', '12', '2130001', NULL, 'Granulatoare pt. negru de fum. Reactoare pt. dehi-', '2.1.6.3.2'),
  (215, '2', '1', '6', '3', '3', '2', '4', '2130001', NULL, 'Instal. pt. preparat solutii, in circuit inchis,', '2.1.6.3.3'),
  (216, '2', '1', '6', '3', '4', '9', '15', '2130001', NULL, 'Alte masini, utilaje si instalatii pt. industria', '2.1.6.3.4'),
  (217, '2', '1', '6', '4', 'NULL', '9', '15', '2130001', NULL, 'Masini, utilaje si instalatii specifice prelucra-', '2.1.6.4'),
  (218, '2', '1', '6', '4', '1', '12', '18', '2130001', NULL, '#NAME?', '2.1.6.4.1'),
  (219, '2', '1', '6', '4', '2', '7', '11', '2130001', NULL, '- agregate pt. taiere hidraulica a cocsului, rege-', '2.1.6.4.2'),
  (220, '2', '1', '6', '5', 'NULL', '8', '12', '2130001', NULL, 'Masini, utilaje si instalatii specifice productiei', '2.1.6.5'),
  (221, '2', '1', '6', '6', 'NULL', '8', '12', '2130001', NULL, 'Alte masini, utilaje si instalatii neregasite in', '2.1.6.6'),
  (222, '2', '1', '7', '0', 'NULL', '0', '0', '2130001', NULL, 'Masini, utilaje si instalatii pt. producerea mate-', '2.1.7'),
  (223, '2', '1', '7', '1', 'NULL', '9', '15', '2130001', NULL, 'Masini, utilaje si instalatii pt. fasonarea produ-', '2.1.7.1'),
  (224, '2', '1', '7', '1', '1', '8', '12', '2130001', NULL, '- masini de fasonat prin presare; - masini de fa-', '2.1.7.1.1'),
  (225, '2', '1', '7', '2', 'NULL', '12', '18', '2130001', NULL, 'Masini, utilaje si instalatii pt. uscarea produse-', '2.1.7.2'),
  (226, '2', '1', '7', '3', 'NULL', '16', '24', '2130001', NULL, 'Masini, utilaje si instalatii pt. arderea produse-', '2.1.7.3'),
  (227, '2', '1', '7', '3', '1', '11', '17', '2130001', NULL, '- cuptoare electrice pt. elaborarea electro-corin-', '2.1.7.3.1'),
  (228, '2', '1', '7', '4', 'NULL', '12', '18', '2130001', NULL, 'Masini, utilaje si instalatii pt. deservirea usca-', '2.1.7.4'),
  (229, '2', '1', '7', '4', '1', '4', '6', '2130001', NULL, '- tipare metalice si de beton, incalzitoare; - ca-', '2.1.7.4.1'),
  (230, '2', '1', '7', '4', '2', '8', '12', '2130001', NULL, '- tipare pt. tuburi din beton;', '2.1.7.4.2'),
  (231, '2', '1', '7', '5', 'NULL', '12', '18', '2130001', NULL, 'Alte masini, utilaje si instalatii neregasite in', '2.1.7.5'),
  (232, '2', '1', '8', '0', 'NULL', '0', '0', '2130001', NULL, 'Masini, utilaje si instalatii pt. silvicultura,', '2.1.8'),
  (233, '2', '1', '8', '1', 'NULL', '8', '12', '2130001', NULL, 'Masini de cojit, despicat, tocat si maruntit.', '2.1.8.1'),
  (234, '2', '1', '8', '1', '1', '2', '3', '2130001', NULL, '- ferastraie cu lant portabile;', '2.1.8.1.1'),
  (235, '2', '1', '8', '2', 'NULL', '8', '12', '2130001', NULL, 'Masini de rindeluit, de frezat, de gaurit si dal-', '2.1.8.2'),
  (236, '2', '1', '8', '2', '1', '2', '4', '2130001', NULL, '- masini portabile de rindeluit, de frezat, de ga-', '2.1.8.2.1'),
  (237, '2', '1', '8', '3', 'NULL', '8', '12', '2130001', NULL, 'Masini de slefuit, de lustruit, masini combinate,', '2.1.8.3'),
  (238, '2', '1', '8', '3', '1', '2', '4', '2130001', NULL, '- masini portabile de slefuit si de lustruit;', '2.1.8.3.1'),
  (239, '2', '1', '8', '4', 'NULL', '8', '12', '2130001', NULL, 'Masini-unelte pt. prelucrarea lemnului prin taiere', '2.1.8.4'),
  (240, '2', '1', '8', '4', '1', '2', '4', '2130001', NULL, '- masini portabile de taiat si de imbinat prin a-', '2.1.8.4.1'),
  (241, '2', '1', '8', '5', 'NULL', '9', '15', '2130001', NULL, 'Masini, utilaje si instalatii pt. uscare, aburire', '2.1.8.5'),
  (242, '2', '1', '8', '5', '1', '4', '6', '2130001', NULL, '#NAME?', '2.1.8.5.1'),
  (243, '2', '1', '8', '6', 'NULL', '9', '15', '2130001', NULL, 'Masini, utilaje si instalatii specifice liniilor', '2.1.8.6'),
  (244, '2', '1', '8', '7', 'NULL', '5', '9', '2130001', NULL, 'Masini, utilaje si instalatii pt. silvicultura.', '2.1.8.7'),
  (245, '2', '1', '8', '8', 'NULL', '8', '12', '2130001', NULL, 'Alte masini, utilaje si instalatii neregasite in', '2.1.8.8'),
  (246, '2', '1', '9', '0', 'NULL', '0', '0', '2130001', NULL, 'Masini, utilaje si instalatii pt. industria celu-', '2.1.9'),
  (247, '2', '1', '9', '1', 'NULL', '10', '16', '2130001', NULL, 'Masini, utilaje si instalatii pt. fabricarea celu-', '2.1.9.1'),
  (248, '2', '1', '9', '1', '1', '5', '9', '2130001', NULL, '- putini din lemn pt. spalare;', '2.1.9.1.1'),
  (249, '2', '1', '9', '2', 'NULL', '8', '12', '2130001', NULL, 'Masini si instalatii pt. fabricarea hartiei, car-', '2.1.9.2'),
  (250, '2', '1', '9', '2', '1', '5', '9', '2130001', NULL, '- tractoare speciale pt. recoltat stuf; - recol-', '2.1.9.2.1'),
  (251, '2', '1', '9', '3', 'NULL', '10', '16', '2130001', NULL, 'Masini si utilaje pt. confectii din hartie si pre-', '2.1.9.3'),
  (252, '2', '1', '9', '4', 'NULL', '8', '12', '2130001', NULL, 'Alte masini, utilaje si instalatii neregasite in', '2.1.9.4'),
  (253, '2', '1', '10', '0', 'NULL', '0', '0', '2130001', NULL, 'Masini, utilaje si instalatii pt. producerea sti-', '2.1.10'),
  (254, '2', '1', '10', '1', 'NULL', '11', '17', '2130001', NULL, 'Cuptoare pt. producerea masei de sticla si trata-', '2.1.10.1'),
  (255, '2', '1', '10', '1', '1', '9', '15', '2130001', NULL, '- cuptoare de topire cu oale; de curbat si de se-', '2.1.10.1.1'),
  (256, '2', '1', '10', '2', 'NULL', '11', '17', '2130001', NULL, 'Masini de ambalat butelii, de spalat si stors pan-', '2.1.10.2'),
  (257, '2', '1', '10', '3', 'NULL', '9', '15', '2130001', NULL, 'Alte masini, utilaje si instalatii neregasite in', '2.1.10.3'),
  (258, '2', '1', '11', '0', 'NULL', '0', '0', '2130001', NULL, 'Masini, utilaje si instalatii pt. industria texti-', '2.1.11'),
  (259, '2', '1', '11', '1', 'NULL', '8', '14', '2130001', NULL, 'Masini pt. prelucrarea primara a fibrelor naturale', '2.1.11.1'),
  (260, '2', '1', '11', '2', 'NULL', '8', '12', '2130001', NULL, 'Masini, utilaje si instaltii din filaturile de ma-', '2.1.11.2'),
  (261, '2', '1', '11', '3', 'NULL', '8', '14', '2130001', NULL, 'Masini si instalatii de albit. Masini si instaltii', '2.1.11.3'),
  (262, '2', '1', '11', '4', 'NULL', '6', '10', '2130001', NULL, 'Masini de tricotat, de impletit, crosetat si inno-', '2.1.11.4'),
  (263, '2', '1', '11', '5', 'NULL', '8', '12', '2130001', NULL, 'Alte masini, utilaje si instalatii neregasite in', '2.1.11.5'),
  (264, '2', '1', '12', '0', 'NULL', '8', '12', '2130001', NULL, 'Masini, utilaje si instalatii pt. industria con-', '2.1.12'),
  (265, '2', '1', '13', '0', 'NULL', '0', '0', '2130001', NULL, 'Masini, utilaje si instalatii pt. industria piela-', '2.1.13'),
  (266, '2', '1', '13', '1', 'NULL', '8', '12', '2130001', NULL, 'Masini, utilaje si instalatii pt. produs talpa ar-', '2.1.13.1'),
  (267, '2', '1', '13', '2', 'NULL', '8', '14', '2130001', NULL, 'Masini, utilaje si instalatii pt. tabacarii, in a-', '2.1.13.2'),
  (268, '2', '1', '13', '2', '1', '16', '24', '2130001', NULL, '- bazine de inmuiat, cenusarit, decalcifiat, pre-', '2.1.13.2.1'),
  (269, '2', '1', '13', '2', '2', '12', '18', '2130001', NULL, '- haspele de inmuiat, cenusarit, decalcifiat, sema', '2.1.13.2.2'),
  (270, '2', '1', '13', '3', 'NULL', '9', '15', '2130001', NULL, 'Alte masini, utilaje si instalatii neregasite in', '2.1.13.3'),
  (271, '2', '1', '14', '0', 'NULL', '0', '0', '2130001', NULL, 'Masini, utilaje si instalatii pt. industria ali-', '2.1.14'),
  (272, '2', '1', '14', '1', 'NULL', '8', '14', '2130001', NULL, 'Masini, utilaje si instalatii pt. abatoare si pro-', '2.1.14.1'),
  (273, '2', '1', '14', '2', 'NULL', '8', '12', '2130001', NULL, 'Masini, utilaje si instalatii pt. lapte si produse', '2.1.14.2'),
  (274, '2', '1', '14', '3', 'NULL', '9', '15', '2130001', NULL, 'Masini, utilaje si instalatii pt. producerea ule-', '2.1.14.3'),
  (275, '2', '1', '14', '4', 'NULL', '8', '12', '2130001', NULL, 'Masini, utilaje si instalatii pt. ambalarea produ-', '2.1.14.4'),
  (276, '2', '1', '14', '5', 'NULL', '13', '21', '2130001', NULL, 'Masini, utilaje si instalatii pt. morarit.', '2.1.14.5'),
  (277, '2', '1', '14', '6', 'NULL', '14', '22', '2130001', NULL, 'Masini, utilaje si instalatii pt. producerea zaha-', '2.1.14.6'),
  (278, '2', '1', '14', '7', 'NULL', '12', '18', '2130001', NULL, 'Masini, utilaje si instalatii pt. producerea pro-', '2.1.14.7'),
  (279, '2', '1', '14', '8', 'NULL', '6', '10', '2130001', NULL, 'Inventar spodaresc din industria alimentara.', '2.1.14.8'),
  (280, '2', '1', '14', '9', 'NULL', '9', '15', '2130001', NULL, 'Alte masini, utilaje si instalatii neregasite in', '2.1.14.9'),
  (281, '2', '1', '15', '0', 'NULL', '8', '14', '2130001', NULL, 'Masini, utilaje si instalatii pt. industria poli-', '2.1.15'),
  (282, '2', '1', '16', '0', 'NULL', '0', '0', '2130001', NULL, 'Masini de forta si utilaje energetice.', '2.1.16'),
  (283, '2', '1', '16', '1', 'NULL', '22', '34', '2130001', NULL, 'Masini generatoare, in afara de:', '2.1.16.1'),
  (284, '2', '1', '16', '1', '1', '16', '24', '2130001', NULL, '- instalatii de preparare a prafului de carbune,', '2.1.16.1.1'),
  (285, '2', '1', '16', '1', '2', '0', '0', '2130001', NULL, '#NAME?', '2.1.16.1.2'),
  (286, '2', '1', '16', '1', '2026-01-02', '12', '18', '2130001', NULL, '- generatoare de curent continuu, de curent alter-', '2.1.16.1.2.1'),
  (287, '2', '1', '16', '1', '2026-02-02', '9', '15', '2130001', NULL, '- grupuri electrogene stationare;', '2.1.16.1.2.2'),
  (288, '2', '1', '16', '1', '2026-03-02', '6', '10', '2130001', NULL, '- grupuri electrogene mobile, grupuri de sudura', '2.1.16.1.2.3'),
  (289, '2', '1', '16', '2', 'NULL', '0', '0', '2130001', NULL, 'Masini motrice:', '2.1.16.2'),
  (290, '2', '1', '16', '2', '1', '12', '18', '2130001', NULL, '- motoare electrice de curent continuu si de cu-', '2.1.16.2.1'),
  (291, '2', '1', '16', '2', '2', '12', '22', '2130001', NULL, ' -turbine cu abur, turbine cu gaze;', '2.1.16.2.2'),
  (292, '2', '1', '16', '2', '3', '12', '22', '2130001', NULL, '- turbine hidraulice;', '2.1.16.2.3'),
  (293, '2', '1', '16', '2', '4', '6', '10', '2130001', NULL, '- motoare cu ardere interna, cu piston, stabile;', '2.1.16.2.4'),
  (294, '2', '1', '16', '2', '5', '16', '24', '2130001', NULL, '- motoare eoliene;', '2.1.16.2.5'),
  (295, '2', '1', '16', '3', 'NULL', '0', '0', '2130001', NULL, 'Transformatoare, redresoare, convertizoare, acumu-', '2.1.16.3'),
  (296, '2', '1', '16', '3', '1', '16', '24', '2130001', NULL, '- transformatoare si autotransformatoare, in afara', '2.1.16.3.1'),
  (297, '2', '1', '16', '3', '2026-01-01', '8', '12', '2130001', NULL, '#NAME?', '2.1.16.3.1.1'),
  (298, '2', '1', '16', '3', '2026-02-01', '4', '6', '2130001', NULL, '- aparate de sudura electrice portabile;', '2.1.16.3.1.2'),
  (299, '2', '1', '16', '3', '2', '12', '18', '2130001', NULL, '- instalatii de redresare; - instalatii de conver-', '2.1.16.3.2'),
  (300, '2', '1', '16', '3', '2026-01-02', '4', '8', '2130001', NULL, '- roboti de pornire mobili;', '2.1.16.3.2.1'),
  (301, '2', '1', '16', '3', '3', '8', '12', '2130001', NULL, '- baterii de acumulatoare; instalatii de compensa-', '2.1.16.3.3'),
  (302, '2', '1', '16', '3', '4', '5', '9', '2130001', NULL, '- baterii de acumulatoare pt. telecomunicatii;', '2.1.16.3.4'),
  (303, '2', '1', '16', '4', 'NULL', '0', '0', '2130001', NULL, 'Compresoare si pompe de vid.', '2.1.16.4'),
  (304, '2', '1', '16', '4', '1', '8', '12', '2130001', NULL, '- compresoare cu piston, stabile;', '2.1.16.4.1'),
  (305, '2', '1', '16', '4', '2', '4', '8', '2130001', NULL, '- compresoare cu piston, mobile;', '2.1.16.4.2'),
  (306, '2', '1', '16', '4', '3', '9', '15', '2130001', NULL, '- compresoare rotative, elicoidale, cu piston ro-', '2.1.16.4.3'),
  (307, '2', '1', '16', '4', '4', '4', '8', '2130001', NULL, '- compresoare rotative, elicoidale, cu piston ro-', '2.1.16.4.4'),
  (308, '2', '1', '16', '4', '5', '8', '12', '2130001', NULL, '- pompe de vid;', '2.1.16.4.5'),
  (309, '2', '1', '16', '5', 'NULL', '8', '12', '2130001', NULL, 'Aparataje pt. statii electrice si posturi de tran-', '2.1.16.5'),
  (310, '2', '1', '16', '6', 'NULL', '12', '18', '2130001', NULL, 'Alte masini, utilaje si instalatii neregasite in', '2.1.16.6'),
  (311, '2', '1', '17', '0', 'NULL', '0', '0', '2130001', NULL, 'Masini, utilaje si instaltii comune care functio-', '2.1.17'),
  (312, '2', '1', '17', '1', 'NULL', '0', '0', '2130001', NULL, 'Pompe si aparate pt. vehicularea lichidelor:', '2.1.17.1'),
  (313, '2', '1', '17', '1', '1', '8', '12', '2130001', NULL, '- pompe centrifuge, in afara de:', '2.1.17.1.1'),
  (314, '2', '1', '17', '1', '2026-01-01', '5', '9', '2130001', NULL, '- pt. lichide slab corozive;', '2.1.17.1.1.1'),
  (315, '2', '1', '17', '1', '2026-02-01', '4', '6', '2130001', NULL, '- pt. lichide cu actiune coroziva sau abraziva;', '2.1.17.1.1.2'),
  (316, '2', '1', '17', '1', '2026-03-01', '3', '5', '2130001', NULL, '- pt. titei;', '2.1.17.1.1.3'),
  (317, '2', '1', '17', '1', '2', '8', '12', '2130001', NULL, '- pompe axiale; - pompe de injectie; - pompe cu', '2.1.17.1.2'),
  (318, '2', '1', '17', '1', '3', '0', '0', '2130001', NULL, '- pompe cu piston:', '2.1.17.1.3'),
  (319, '2', '1', '17', '1', '2026-01-03', '6', '10', '2130001', NULL, '- pt. lichide necorosive;', '2.1.17.1.3.1'),
  (320, '2', '1', '17', '1', '2026-02-03', '4', '8', '2130001', NULL, '- pt. lichide cu actiune abraziva si coroziva;', '2.1.17.1.3.2'),
  (321, '2', '1', '17', '1', '2026-03-03', '2', '4', '2130001', NULL, '- pt. extractia titeiului;', '2.1.17.1.3.3'),
  (322, '2', '1', '17', '1', '4', '6', '10', '2130001', NULL, '- pompe cu pistonase, pompe cu membrana si pompe', '2.1.17.1.4'),
  (323, '2', '1', '17', '1', '2026-01-04', '2', '4', '2130001', NULL, '- pompe de adancime cu cavitati progresive pt. ex-', '2.1.17.1.4.1'),
  (324, '2', '1', '17', '2', 'NULL', '6', '10', '2130001', NULL, 'Masini si utilaje comune pt prelucrarea mecanica a', '2.1.17.2'),
  (325, '2', '1', '17', '2', '1', '12', '18', '2130001', NULL, '#NAME?', '2.1.17.2.1'),
  (326, '2', '1', '17', '3', 'NULL', '6', '10', '2130001', NULL, 'Ventilatoare, aeroterme si microcentrale termice', '2.1.17.3'),
  (327, '2', '1', '17', '3', '1', '4', '6', '2130001', NULL, '- aparate de climatizare;', '2.1.17.3.1'),
  (328, '2', '1', '17', '4', 'NULL', '0', '0', '2130001', NULL, 'Mijloace de depozitare (rezervoare, tancuri, bun-', '2.1.17.4'),
  (329, '2', '1', '17', '4', 'b', '9', '15', '2130001', NULL, 'b) mediu puternic coroziv;', '2.1.17.4.b'),
  (330, '2', '1', '17', '5', 'NULL', '0', '0', '2130001', NULL, 'Amestecatoare si omogenizatoare:', '2.1.17.5'),
  (331, '2', '1', '17', '5', 'b', '8', '12', '2130001', NULL, 'b) mediu puternic coroziv;', '2.1.17.5.b'),
  (332, '2', '1', '17', '6', 'NULL', '9', '15', '2130001', NULL, 'Masini si instalatii pt. industria frigului.', '2.1.17.6'),
  (333, '2', '1', '17', '7', 'NULL', '8', '12', '2130001', NULL, 'Alte masini, utilaje si instalatii neregasite in', '2.1.17.7'),
  (334, '2', '1', '18', '0', 'NULL', '12', '18', '2130001', NULL, 'Utilaje specifice product. de electrozi din grafit', '2.1.18'),
  (335, '2', '1', '19', '0', 'NULL', '0', '0', '2130001', NULL, 'Unelte, dispozitive, instrumente si truse de scule', '2.1.19'),
  (336, '2', '1', '20', '0', 'NULL', '0', '0', '2130001', NULL, 'Masini si utilaje pt. constructii.', '2.1.20'),
  (337, '2', '1', '20', '1', 'NULL', '4', '8', '2130001', NULL, 'Masini si utilaje pt saparea si pregatirea terenu-', '2.1.20.1'),
  (338, '2', '1', '20', '1', '1', '6', '10', '2130001', NULL, '- excavatoare de peste 150 kW;', '2.1.20.1.1'),
  (339, '2', '1', '20', '2', 'NULL', '4', '8', '2130001', NULL, 'Masini si utilaje pt.lucrarile de fundatii, lucra-', '2.1.20.2'),
  (340, '2', '1', '20', '2', '1', '6', '10', '2130001', NULL, '- sonete;', '2.1.20.2.1'),
  (341, '2', '1', '20', '2', '2', '2', '4', '2130001', NULL, '- ciocane pneumatice;', '2.1.20.2.2'),
  (342, '2', '1', '20', '2', '3', '3', '5', '2130001', NULL, '- scuturi;', '2.1.20.2.3'),
  (343, '2', '1', '20', '3', 'NULL', '6', '10', '2130001', NULL, 'Masini, utilaje si instalatii pt. prepararea,', '2.1.20.3'),
  (344, '2', '1', '20', '3', '1', '4', '8', '2130001', NULL, '- betoniere si malaxoare, autobetoniere, pompe si', '2.1.20.3.1'),
  (345, '2', '1', '20', '3', '2', '6', '10', '2130001', NULL, '- centrale de beton;', '2.1.20.3.2'),
  (346, '2', '1', '20', '3', '3', '3', '5', '2130001', NULL, '- vibratoare de interior si de exterior pt compac-', '2.1.20.3.3'),
  (347, '2', '1', '20', '4', 'NULL', '4', '8', '2130001', NULL, 'Masini, utilaje si instalatii pt. lucrari de zida-', '2.1.20.4'),
  (348, '2', '1', '20', '4', '1', '2', '4', '2130001', NULL, '- unelte mecanice portabile (electrice, pneumatice', '2.1.20.4.1'),
  (349, '2', '1', '20', '5', 'NULL', '12', '18', '2130001', NULL, 'Masini, utilaje si instalatii pt. lucrari hidro-', '2.1.20.5'),
  (350, '2', '1', '20', '5', '1', '12', '18', '2130001', NULL, '- dragi;', '2.1.20.5.1'),
  (351, '2', '1', '20', '5', '2', '9', '15', '2130001', NULL, '- greifere plutitoare;', '2.1.20.5.2'),
  (352, '2', '1', '20', '5', '3', '4', '8', '2130001', NULL, '- elevatoare;', '2.1.20.5.3'),
  (353, '2', '1', '20', '6', 'NULL', '6', '10', '2130001', NULL, 'Masini, utilaje si instalatii pt. constructii si', '2.1.20.6'),
  (354, '2', '1', '20', '6', '1', '3', '5', '2130001', NULL, '- compactoare tractate si autopropulsate vibratoa-', '2.1.20.6.1'),
  (355, '2', '1', '20', '7', 'NULL', '6', '10', '2130001', NULL, 'Masini, utilaje si instalatii pt. constructii si', '2.1.20.7'),
  (356, '2', '1', '20', '7', '1', '3', '5', '2130001', NULL, '- ciocane de burat prin vibrare;', '2.1.20.7.1'),
  (357, '2', '1', '20', '7', '2', '5', '9', '2130001', NULL, '- masini de burat;', '2.1.20.7.2'),
  (358, '2', '1', '20', '7', '3', '6', '10', '2130001', NULL, '- utilaje pt. indreptat si indoit sine;', '2.1.20.7.3'),
  (359, '2', '1', '20', '7', '4', '6', '10', '2130001', NULL, '- masini pt. montarea si sudarea sinei;', '2.1.20.7.4'),
  (360, '2', '1', '20', '7', '5', '6', '10', '2130001', NULL, '- masini pt. pozarea caii, utilaje de masurat si', '2.1.20.7.5'),
  (361, '2', '1', '20', '8', 'NULL', '4', '8', '2130001', NULL, 'Masini pt. executarea armaturilor pt. beton.', '2.1.20.8'),
  (362, '2', '1', '20', '9', 'NULL', '4', '8', '2130001', NULL, 'Masini, utilaje si instalatii pt. lucrari de con-', '2.1.20.9'),
  (363, '2', '1', '20', '10', 'NULL', '2', '4', '2130001', NULL, 'Unelte, dispozitive si instrumente folosite in con', '2.1.20.10'),
  (364, '2', '1', '20', '11', 'NULL', '6', '10', '2130001', NULL, 'Alte masini, utilaje si instalatii neregasite in', '2.1.20.11'),
  (365, '2', '1', '21', '0', 'NULL', '0', '0', '2130001', NULL, 'Masini, utilaje si instalatii pt. agricultura.', '2.1.21'),
  (366, '2', '1', '21', '1', 'NULL', '0', '0', '2130001', NULL, 'Masini si utilaje pt. lucrarea solului.', '2.1.21.1'),
  (367, '2', '1', '21', '1', '1', '4', '8', '2130001', NULL, '- tractoare agricole; - masini pt. administrat in-', '2.1.21.1.1'),
  (368, '2', '1', '21', '1', '2', '8', '12', '2130001', NULL, '- utilaje si instalatii pt. irigatii; - masini pt.', '2.1.21.1.2'),
  (369, '2', '1', '21', '1', '2026-01-02', '5', '9', '2130001', NULL, '- grape, netezitoare si nivelatoare;', '2.1.21.1.2.1'),
  (370, '2', '1', '21', '2', 'NULL', '8', '12', '2130001', NULL, 'Masini, instalatii si utilaje pt. zootehnie. Ma-', '2.1.21.2'),
  (371, '2', '1', '21', '3', 'NULL', '8', '12', '2130001', NULL, 'Masini, instalatii si utilaje pt. legumicultura,', '2.1.21.3'),
  (372, '2', '1', '21', '4', 'NULL', '12', '20', '2130001', NULL, 'Masini, instalatii si utilaje pt. producerea bio-', '2.1.21.4'),
  (373, '2', '1', '21', '5', 'NULL', '2', '4', '2130001', NULL, 'Unelte, dispozitive si instrumente folosite in a-', '2.1.21.5'),
  (374, '2', '1', '21', '6', 'NULL', '6', '10', '2130001', NULL, 'Alte masini, utilaje si instalatii neregasite in', '2.1.21.6'),
  (375, '2', '1', '22', '0', 'NULL', '0', '0', '2130001', NULL, 'Masini, utilaje si instaltii pt. transporturi si', '2.1.22'),
  (376, '2', '1', '22', '1', 'NULL', '0', '0', '2130001', NULL, 'Masini, utilaje si instaltii pt. transport fero-', '2.1.22.1'),
  (377, '2', '1', '22', '1', '1', '8', '12', '2130001', NULL, '- masini, utilaje si instalatii pt. mentenanta li-', '2.1.22.1.1'),
  (378, '2', '1', '22', '1', '2', '16', '24', '2130001', NULL, '#NAME?', '2.1.22.1.2'),
  (379, '2', '1', '22', '1', '3', '11', '17', '2130001', NULL, '#NAME?', '2.1.22.1.3'),
  (380, '2', '1', '22', '2', 'NULL', '9', '15', '2130001', NULL, 'Masini, utilaje si instalatii pt. mentenanta mij-', '2.1.22.2'),
  (381, '2', '1', '22', '3', 'NULL', '0', '0', '2130001', NULL, 'Masini, utilaje si instalatii pt. mentenanta nave-', '2.1.22.3'),
  (382, '2', '1', '22', '3', '1', '8', '14', '2130001', NULL, '- barci pt. scafandrii, din metal;', '2.1.22.3.1'),
  (383, '2', '1', '22', '3', '2', '4', '6', '2130001', NULL, '- pompe de aer pt. scafandri;', '2.1.22.3.2'),
  (384, '2', '1', '22', '3', '3', '20', '30', '2130001', NULL, '- pontoane maritime fluviale; - docuri plutitoare;', '2.1.22.3.3'),
  (385, '2', '1', '22', '3', '4', '16', '24', '2130001', NULL, '- masini, utilaje si instalatii pt. intretinerea', '2.1.22.3.4'),
  (386, '2', '1', '22', '3', '5', '16', '24', '2130001', NULL, 'uzine electrice plutitoare; nave pt. stins incen-', '2.1.22.3.5'),
  (387, '2', '1', '22', '4', 'NULL', '8', '12', '2130001', NULL, 'Masini, utilaje si instalatii pt. exploatarea,', '2.1.22.4'),
  (388, '2', '1', '22', '5', 'NULL', '9', '15', '2130001', NULL, 'Masini, utilaje si instalatii pt. posta, presa si', '2.1.22.5'),
  (389, '2', '1', '22', '5', '1', '12', '18', '2130001', NULL, '- centrale automate (telefonice, telegrafice), a-', '2.1.22.5.1'),
  (390, '2', '1', '22', '5', '2', '8', '12', '2130001', NULL, '- centrale automate (telefonice, telegrafice), a-', '2.1.22.5.2'),
  (391, '2', '1', '22', '5', '3', '5', '9', '2130001', NULL, '- echipamente digitale de telecomunicatii si in-', '2.1.22.5.3'),
  (392, '2', '1', '22', '6', 'NULL', '5', '9', '2130001', NULL, 'Masini, utilaje si instalatii pt. radio, televi-', '2.1.22.6'),
  (393, '2', '1', '22', '6', '1', '9', '15', '2130001', NULL, '- statii de emisie, emitatoare, translatoare si', '2.1.22.6.1'),
  (394, '2', '1', '22', '6', '2', '8', '12', '2130001', NULL, '- statii radio, radiotelefoane mobile, rame de ra-', '2.1.22.6.2'),
  (395, '2', '1', '22', '6', '3', '4', '8', '2130001', NULL, '#NAME?', '2.1.22.6.3'),
  (396, '2', '1', '22', '6', '4', '2', '4', '2130001', NULL, '#NAME?', '2.1.22.6.4'),
  (397, '2', '1', '22', '7', 'NULL', '4', '8', '2130001', NULL, 'Ech., utilaje si aparate pt. studiouri de radio si', '2.1.22.7'),
  (398, '2', '1', '22', '7', '1', '9', '15', '2130001', NULL, '#NAME?', '2.1.22.7.1'),
  (399, '2', '1', '22', '8', 'NULL', '3', '5', '2130001', NULL, 'Unelte, dispozitive si instrumente pt. transpor-', '2.1.22.8'),
  (400, '2', '1', '22', '9', 'NULL', '8', '12', '2130001', NULL, 'Alte masini, utilaje si inst. neregasite in cadrul', '2.1.22.9'),
  (401, '2', '1', '23', '0', 'NULL', '0', '0', '2130001', NULL, 'Masini, utilaje si instalatii pt. circulatia mar-', '2.1.23'),
  (402, '2', '1', '23', '1', 'NULL', '5', '9', '2130001', NULL, 'Masini pt. pregatirea alimentelor', '2.1.23.1'),
  (403, '2', '1', '23', '2', 'NULL', '8', '12', '2130001', NULL, 'Masini de spalat vesela si tacamuri; dulapuri pt.', '2.1.23.2'),
  (404, '2', '1', '23', '3', 'NULL', '6', '10', '2130001', NULL, 'Masini si utilaje pentru prepararea mancarurilor,', '2.1.23.3'),
  (405, '2', '1', '23', '3', '1', '5', '9', '2130001', NULL, '#NAME?', '2.1.23.3.1'),
  (406, '2', '1', '23', '4', 'NULL', '5', '9', '2130001', NULL, 'Automate si semiautomate comerciale. Jocuri de no-', '2.1.23.4'),
  (407, '2', '1', '23', '5', 'NULL', '4', '8', '2130001', NULL, 'Unelte, dispozitive, instrumente pentru circulatia', '2.1.23.5'),
  (408, '2', '1', '23', '6', 'NULL', '5', '9', '2130001', NULL, 'Alte masini, utilaje si inst. neregasite in cadrul', '2.1.23.6'),
  (409, '2', '1', '24', '0', 'NULL', '0', '0', '2130001', NULL, 'Masini, utilaje si instalatii pt. spodaria comu-', '2.1.24'),
  (410, '2', '1', '24', '1', 'NULL', '6', '10', '2130001', NULL, 'Masini pentru spalatorii si curatatorii chimice', '2.1.24.1'),
  (411, '2', '1', '24', '2', 'NULL', '6', '10', '2130001', NULL, 'Masini, utilaje si instalatii de salubritate si', '2.1.24.2'),
  (412, '2', '1', '24', '3', 'NULL', '8', '12', '2130001', NULL, 'Masini, echipamente si instalatii pentru stins in-', '2.1.24.3'),
  (413, '2', '1', '24', '3', '1', '12', '18', '2130001', NULL, '#NAME?', '2.1.24.3.1'),
  (414, '2', '1', '24', '4', 'NULL', '19', '29', '2130001', NULL, 'Utilaje si instalatii pt. alimentarea cu apa, pt.', '2.1.24.4'),
  (415, '2', '1', '24', '4', '1', '5', '9', '2130001', NULL, '- aparate de clorinare;', '2.1.24.4.1'),
  (416, '2', '1', '24', '4', '2', '24', '36', '2130001', NULL, '- poduri recicloare;', '2.1.24.4.2'),
  (417, '2', '1', '24', '5', 'NULL', '8', '12', '2130001', NULL, 'Masini, utilaje si instalatii pt. tratarea deseu-', '2.1.24.5'),
  (418, '2', '1', '24', '6', 'NULL', '6', '10', '2130001', NULL, 'Recipiente pt. depozitarea deseurilor menajere, in', '2.1.24.6'),
  (419, '2', '1', '24', '6', '1', '4', '6', '2130001', NULL, '- rampe ecologice;', '2.1.24.6.1'),
  (420, '2', '1', '24', '7', 'NULL', '12', '18', '2130001', NULL, 'Alte masini, utilaje si instalatii neregasite in', '2.1.24.7'),
  (421, '2', '1', '25', '0', 'NULL', '0', '0', '2130001', NULL, 'Masini, utilaje si instalatii pt. ocrotirea sana-', '2.1.25'),
  (422, '2', '1', '25', '1', 'NULL', '8', '12', '2130001', NULL, 'Aparate si instrumente pt. oftalmologie, pt. oto-', '2.1.25.1'),
  (423, '2', '1', '25', '2', 'NULL', '8', '12', '2130001', NULL, 'Aparate si instrumente pt. diagnostic, pt. chirur-', '2.1.25.2'),
  (424, '2', '1', '25', '2', '1', '4', '8', '2130001', NULL, '- aparate de inalta tehnmologie; - aparate pt. ma-', '2.1.25.2.1'),
  (425, '2', '1', '25', '3', 'NULL', '9', '15', '2130001', NULL, 'Aparate, instrumente, utilaje si instalatii pt.', '2.1.25.3'),
  (426, '2', '1', '25', '4', 'NULL', '8', '12', '2130001', NULL, 'Alte masini, utilaje si instalatii neregasite in', '2.1.25.4'),
  (427, '2', '1', '26', '0', 'NULL', '0', '0', '2130001', NULL, 'Alte masini, utilaje si instalatii.', '2.1.26'),
  (428, '2', '1', '26', '1', 'NULL', '8', '12', '2130001', NULL, 'Masini, aparate si instalatii pt.producerea de', '2.1.26.1'),
  (429, '2', '1', '26', '1', '1', '4', '8', '2130001', NULL, '- lampi fulger electronice, proiectoare si cutii', '2.1.26.1.1'),
  (430, '2', '1', '26', '2', 'NULL', '9', '15', '2130001', NULL, 'Masini, aparate si instalatii fotografice; utilaje', '2.1.26.2'),
  (431, '2', '1', '26', '2', '1', '12', '18', '2130001', NULL, '- cortine, scene;', '2.1.26.2.1'),
  (432, '2', '1', '26', '2', '2', '6', '10', '2130001', NULL, '- scene metalice demontabile;', '2.1.26.2.2'),
  (433, '2', '1', '26', '3', 'NULL', '8', '12', '2130001', NULL, 'Instrumente muzicale si automate muzicale, in afa-', '2.1.26.3'),
  (434, '2', '1', '26', '3', '1', '40', '60', '2130001', NULL, '- orga clasica cu comanda electrica;', '2.1.26.3.1'),
  (435, '2', '1', '26', '4', 'NULL', '6', '10', '2130001', NULL, 'Masini, utilaje si instalatii pt. producerea de', '2.1.26.4'),
  (436, '2', '1', '26', '5', 'NULL', '9', '15', '2130001', NULL, 'Masini si utilaje pt. hidrometrie. Masini si echip', '2.1.26.5'),
  (437, '2', '1', '26', '5', '1', '4', '8', '2130001', NULL, '- unelte si instrumente de frizerie, cosmetica si', '2.1.26.5.1'),
  (438, '2', '1', '27', '0', 'NULL', '4', '8', '2130001', NULL, 'Accesorii de productie', '2.1.27'),
  (439, '2', '1', '28', '0', 'NULL', '8', '12', '2130001', NULL, 'Alte echipamente tehnologice (masini, utilaje si', '2.1.28'),
  (440, '2', '2', '0', '0', 'NULL', '0', '0', '2130002', NULL, 'Aparate si instalatii de masurare, control si re-', '2.2'),
  (441, '2', '2', '1', '0', 'NULL', '0', '0', '2130002', NULL, 'Aparate si instalatii pt. masurarea marimilor geo-', '2.2.1'),
  (442, '2', '2', '1', '1', 'NULL', '8', '12', '2130002', NULL, 'Aparate, instrumente si instalatii pt. masurarea', '2.2.1.1'),
  (443, '2', '2', '1', '1', '1', '12', '18', '2130002', NULL, '- bascule romane pod pt. autovehicule si vaane;', '2.2.1.1.1'),
  (444, '2', '2', '1', '1', '2', '4', '6', '2130002', NULL, '- aparate de cantarit si marcat;', '2.2.1.1.2'),
  (445, '2', '2', '1', '1', '3', '4', '8', '2130002', NULL, '- dozatoare, debitmetre, contoare pt. lichide si g', '2.2.1.1.3'),
  (446, '2', '2', '1', '2', 'NULL', '8', '12', '2130002', NULL, 'Alte aparate si instalatii pt. masurarea marimilor', '2.2.1.2'),
  (447, '2', '2', '2', '0', 'NULL', '0', '0', '2130002', NULL, 'Aparate si instalatii pt. masurarea timpului,', '2.2.2'),
  (448, '2', '2', '2', '1', 'NULL', '9', '15', '2130002', NULL, 'Aparate si instalatii etalon mecanice si electro-', '2.2.2.1'),
  (449, '2', '2', '2', '2', 'NULL', '8', '12', '2130002', NULL, 'Punti de masurat, comparatoare si analizoare de', '2.2.2.2'),
  (450, '2', '2', '2', '2', '1', '4', '6', '2130002', NULL, '- aparate portabile;', '2.2.2.2.1'),
  (451, '2', '2', '2', '3', 'NULL', '8', '12', '2130002', NULL, 'Alte aparate si instalatii pt. masurarea timpului,', '2.2.2.3'),
  (452, '2', '2', '3', '0', 'NULL', '0', '0', '2130002', NULL, 'Aparate si instalatii pt. masurarea marimilor e-', '2.2.3'),
  (453, '2', '2', '3', '1', 'NULL', '4', '6', '2130002', NULL, 'Elemente Waston; aparate portabile.', '2.2.3.1'),
  (454, '2', '2', '3', '2', 'NULL', '8', '12', '2130002', NULL, 'Alte aparate si instalatii pt. masurarea marimilor', '2.2.3.2'),
  (455, '2', '2', '4', '0', 'NULL', '0', '0', '2130002', NULL, 'Aparate si instalatii pt. masurarea marimilor ter-', '2.2.4'),
  (456, '2', '2', '4', '1', 'NULL', '4', '6', '2130002', NULL, 'Termometre de sticla si de cuart; bimetalice si', '2.2.4.1'),
  (457, '2', '2', '4', '2', 'NULL', '4', '8', '2130002', NULL, 'Contoare pt. apa calda si energie termica.', '2.2.4.2'),
  (458, '2', '2', '4', '3', 'NULL', '8', '12', '2130002', NULL, 'Alte aparate si instalatii pt. pt. masurarea mari-', '2.2.4.3'),
  (459, '2', '2', '5', '0', 'NULL', '0', '0', '2130002', NULL, 'Aparate si instalatii pt. masurarea marimilor ana-', '2.2.5'),
  (460, '2', '2', '5', '1', 'NULL', '24', '36', '2130002', NULL, 'Prese hidraulice, platforme seismice pt. incercari', '2.2.5.1'),
  (461, '2', '2', '5', '2', 'NULL', '8', '12', '2130002', NULL, 'Alte aparate si instalatii pt. masurarea marimilor', '2.2.5.2'),
  (462, '2', '2', '6', '0', 'NULL', '0', '0', '2130002', NULL, 'Utilaje si accesorii de laborator.', '2.2.6'),
  (463, '2', '2', '6', '1', 'NULL', '4', '6', '2130002', NULL, 'Utilaje si accesorii de laborator executate din', '2.2.6.1'),
  (464, '2', '2', '6', '2', 'NULL', '8', '12', '2130002', NULL, 'Alte utilaje si accesorii de laborator neregasite', '2.2.6.2'),
  (465, '2', '2', '7', '0', 'NULL', '4', '6', '2130002', NULL, 'Aparate si instalatii pt. cercetare stiintifica.', '2.2.7'),
  (466, '2', '2', '8', '0', 'NULL', '8', '12', '2130002', NULL, 'Instalatii pt. comanda si reglarea automata a pro-', '2.2.8'),
  (467, '2', '2', '9', '0', 'NULL', '2', '4', '2130002', NULL, 'Calculatoare electronice si echipamente periferice', '2.2.9'),
  (468, '2', '2', '10', '0', 'NULL', '8', '12', '2130002', NULL, 'Alte aparate si instalatii de masurare, control si', '2.2.10'),
  (469, '2', '3', '0', '0', 'NULL', '0', '0', '2130003', NULL, 'Mijloace de transport', '2.3.0'),
  (470, '2', '3', '1', '0', 'NULL', '0', '0', '2130003', NULL, 'Mijloace de transport feroviare.', '2.3.1'),
  (471, '2', '3', '1', '1', 'NULL', '12', '18', '2130003', NULL, 'Locomotive, locotractoare si automotoare de ecar-', '2.3.1.1'),
  (472, '2', '3', '1', '2', 'NULL', '6', '10', '2130003', NULL, 'Locomotive si locotractoare pt. transport minier.', '2.3.1.2'),
  (473, '2', '3', '1', '3', 'NULL', '12', '18', '2130003', NULL, 'Patruciclete si triciclete pe linie si vanete de', '2.3.1.3'),
  (474, '2', '3', '1', '4', 'NULL', '9', '15', '2130003', NULL, 'Alte mijloace de transport feroviare neregasite in', '2.3.1.4'),
  (475, '2', '3', '2', '0', 'NULL', '0', '0', '2130003', NULL, 'Mijloace de transport auto.', '2.3.2'),
  (476, '2', '3', '2', '1', 'NULL', '0', '0', '2130003', NULL, 'Mijloace de transport pt. persoane:', '2.3.2.1'),
  (477, '2', '3', '2', '1', '1', '4', '6', '2130003', NULL, '- autoturisme, in afara de:', '2.3.2.1.1'),
  (478, '2', '3', '2', '1', '2026-01-01', '3', '5', '2130003', NULL, '- taxiuri;', '2.3.2.1.1.1'),
  (479, '2', '3', '2', '1', '2', '4', '8', '2130003', NULL, '- microbuze;', '2.3.2.1.2'),
  (480, '2', '3', '2', '1', '3', '5', '9', '2130003', NULL, '- autobuze, in afara de:', '2.3.2.1.3'),
  (481, '2', '3', '2', '1', '2026-01-03', '4', '8', '2130003', NULL, '- autobuze pt. transport urban;', '2.3.2.1.3.1'),
  (482, '2', '3', '2', '1', '4', '3', '5', '2130003', NULL, '- motociclete si biciclete;', '2.3.2.1.4'),
  (483, '2', '3', '2', '2', 'NULL', '0', '0', '2130003', NULL, 'Mijloace de transport auto, pt. marfuri.', '2.3.2.2'),
  (484, '2', '3', '2', '2', '1', '4', '6', '2130003', NULL, '- autocamioane si autocamioane cu platforma fixa,', '2.3.2.2.1'),
  (485, '2', '3', '2', '2', '2', '4', '8', '2130003', NULL, '- autocamioane, autodube si autofurane cu plat-', '2.3.2.2.2'),
  (486, '2', '3', '2', '2', '3', '4', '6', '2130003', NULL, '- autocamioane cu platforma basculanta si dumpere;', '2.3.2.2.3'),
  (487, '2', '3', '2', '2', '4', '4', '8', '2130003', NULL, '- autotractoare si autotractoare cu sa;', '2.3.2.2.4'),
  (488, '2', '3', '2', '2', '5', '4', '6', '2130003', NULL, '- tractore pe roti si pe senile;', '2.3.2.2.5'),
  (489, '2', '3', '2', '2', '6', '4', '6', '2130003', NULL, '- remorci cu platforma fixa si basculanta si re-', '2.3.2.2.6'),
  (490, '2', '3', '2', '2', '7', '5', '9', '2130003', NULL, '#NAME?', '2.3.2.2.7'),
  (491, '2', '3', '2', '2', '8', '3', '5', '2130003', NULL, '#NAME?', '2.3.2.2.8'),
  (492, '2', '3', '2', '2', '9', '0', '0', '2130003', NULL, '- autovehicule cu destinatie speciala:', '2.3.2.2.9'),
  (493, '2', '3', '2', '2', '2026-01-09', '4', '8', '2130003', NULL, '- autoturnuri, autotelescoape, autoateliere si au-', '2.3.2.2.9.1'),
  (494, '2', '3', '2', '2', '2026-02-09', '4', '6', '2130003', NULL, '- autovehicule pt. transportul materialelor pul-', '2.3.2.2.9.2'),
  (495, '2', '3', '2', '2', '2026-03-09', '5', '9', '2130003', NULL, '- alte autovehicule cu destinatie speciala;', '2.3.2.2.9.3'),
  (496, '2', '3', '2', '3', 'NULL', '4', '8', '2130003', NULL, 'Alte mijloace de transport auto neregasite in ca-', '2.3.2.3'),
  (497, '2', '3', '3', '0', 'NULL', '0', '0', '2130003', NULL, 'Mijloace de transport naval.', '2003-03-02'),
  (498, '2', '3', '3', '1', 'NULL', '16', '24', '2130003', NULL, 'Nave maritime de calatori, de cursa lunga si cos-', '2.3.3.1'),
  (499, '2', '3', '3', '2', 'NULL', '16', '24', '2130003', NULL, 'Mahoane maritime, in afara de:', '2.3.3.2'),
  (500, '2', '3', '3', '2', '1', '9', '15', '2130003', NULL, '#NAME?', '2.3.3.2.1'),
  (501, '2', '3', '3', '3', 'NULL', '16', '24', '2130003', NULL, 'Nave maritime de pescuit, in afara de:', '2.3.3.3'),
  (502, '2', '3', '3', '3', '1', '9', '15', '2130003', NULL, '- pescadoare cu corp din lemn;', '2.3.3.3.1'),
  (503, '2', '3', '3', '3', '2', '14', '22', '2130003', NULL, '- pescadoare cu corp metalic; - cutere cu corp din', '2.3.3.3.2'),
  (504, '2', '3', '3', '4', 'NULL', '16', '24', '2130003', NULL, 'Doc plutitor.', '2.3.3.4'),
  (505, '2', '3', '3', '5', 'NULL', '14', '22', '2130003', NULL, 'Salupe maritime pt. calatori. Salupe maritime. Na-', '2.3.3.5'),
  (506, '2', '3', '3', '6', 'NULL', '12', '18', '2130003', NULL, 'Pilotine maritime.', '2.3.3.6'),
  (507, '2', '3', '3', '7', 'NULL', '0', '0', '2130003', NULL, 'Ambarcatiuni maritime auxiliare, barci maritime si', '2.3.3.7'),
  (508, '2', '3', '3', '7', '1', '9', '15', '2130003', NULL, '- cu corp din lemn;', '2.3.3.7.1'),
  (509, '2', '3', '3', '7', '2', '14', '22', '2130003', NULL, '- cu corp din metal;', '2.3.3.7.2'),
  (510, '2', '3', '3', '8', 'NULL', '8', '14', '2130003', NULL, 'Ambarcatiuni fluviale de agrement (barci de agre-', '2.3.3.8'),
  (511, '2', '3', '3', '9', 'NULL', '8', '14', '2130003', NULL, 'Ambarcatii fluviale auxiliare de deservire genera-', '2.3.3.9'),
  (512, '2', '3', '3', '9', '1', '12', '18', '2130003', NULL, '- cu corp metalic;', '2.3.3.9.1'),
  (513, '2', '3', '3', '10', 'NULL', '6', '10', '2130003', NULL, 'Barci pescaresti.', '2.3.3.10'),
  (514, '2', '3', '3', '11', 'NULL', '12', '18', '2130003', NULL, 'Alte mijloace de transport naval neregasite in ca-', '2.3.3.11'),
  (515, '2', '3', '4', '0', 'NULL', '0', '0', '2130003', NULL, 'Mijloace de transport aerian.', '2.3.4'),
  (516, '2', '3', '4', '1', 'NULL', '14', '22', '2130003', NULL, 'Avioane pt. transport de calatori, marfuri si mix-', '2.3.4.1'),
  (517, '2', '3', '4', '2', 'NULL', '4', '8', '2130003', NULL, 'Avioane pt. destinatie speciala: imprastiere in-', '2.3.4.2'),
  (518, '2', '3', '4', '3', 'NULL', '4', '8', '2130003', NULL, 'Elicoptere pt. transport de calatori, marfuri sau', '2.3.4.3'),
  (519, '2', '3', '4', '4', 'NULL', '8', '12', '2130003', NULL, 'Alte mijloace de transport aerian neregasite in', '2.3.4.4'),
  (520, '2', '3', '5', '0', 'NULL', '0', '0', '2130003', NULL, 'Mijloace specifice pt. transportul urban de cala-', '2.3.5'),
  (521, '2', '3', '5', '1', 'NULL', '11', '17', '2130003', NULL, 'Mijloace de transport electric urban pe sine.', '2.3.5.1'),
  (522, '2', '3', '5', '2', 'NULL', '6', '10', '2130003', NULL, 'Mijloace de transport electric urban pe pneuri', '2.3.5.2'),
  (523, '2', '3', '5', '3', 'NULL', '8', '12', '2130003', NULL, 'Alte mijloace specifice pt. transportul urban de', '2.3.5.3'),
  (524, '2', '3', '6', '0', 'NULL', '0', '0', '2130003', NULL, 'Utilaje si instalatii de transportat si ridicat.', '2.3.6'),
  (525, '2', '3', '6', '1', 'NULL', '6', '10', '2130003', NULL, 'Mecanisme de ridicat (vinciuri, trolii etc.). Ma-', '2.3.6.1'),
  (526, '2', '3', '6', '1', '1', '16', '24', '2130003', NULL, '- macarale plutitoare;', '2.3.6.1.1'),
  (527, '2', '3', '6', '1', '2', '12', '18', '2130003', NULL, '- macarale feroviare si macarale transcontainer;', '2.3.6.1.2'),
  (528, '2', '3', '6', '2', 'NULL', '9', '15', '2130003', NULL, 'Macarale rotitoare: macarale rulante cu platforma', '2.3.6.2'),
  (529, '2', '3', '6', '2', '1', '8', '12', '2130003', NULL, '- macarale rotitoare stationare, fixe, cu coloana,', '2.3.6.2.1'),
  (530, '2', '3', '6', '2', '2', '6', '10', '2130003', NULL, '- macarale mobile pe pneuri si senile, automacara-', '2.3.6.2.2'),
  (531, '2', '3', '6', '3', 'NULL', '0', '0', '2130003', NULL, 'Ascensoare:', '2.3.6.3'),
  (532, '2', '3', '6', '3', '1', '5', '9', '2130003', NULL, '- de materiale si persoane pt. lucrari de con-', '2.3.6.3.1'),
  (533, '2', '3', '6', '3', '2', '8', '12', '2130003', NULL, '- de persoane pt. cladiri;', '2.3.6.3.2'),
  (534, '2', '3', '6', '3', '3', '12', '18', '2130003', NULL, '- de materiale si persoane pt. lucrari miniere;', '2.3.6.3.3'),
  (535, '2', '3', '6', '4', 'NULL', '8', '12', '2130003', NULL, 'Transportoare si instalatii de transport pneumatic', '2.3.6.4'),
  (536, '2', '3', '6', '4', '1', '7', '11', '2130003', NULL, '- transportoare cu banda fixe;', '2.3.6.4.1'),
  (537, '2', '3', '6', '4', '2', '5', '9', '2130003', NULL, '- transportoare cu banda mobile;', '2.3.6.4.2'),
  (538, '2', '3', '6', '4', '3', '3', '5', '2130003', NULL, '- transportoare elicoidale si cu raclete;', '2.3.6.4.3'),
  (539, '2', '3', '6', '4', '4', '8', '14', '2130003', NULL, '- transportoare cu vid;', '2.3.6.4.4'),
  (540, '2', '3', '6', '5', 'NULL', '8', '12', '2130003', NULL, 'Elevatoare, escalatoare si alimentatoare.', '2.3.6.5'),
  (541, '2', '3', '6', '6', 'NULL', '6', '10', '2130003', NULL, 'incarcatoare, impingatoare si basculatoare, in a-', '2.3.6.6'),
  (542, '2', '3', '6', '6', '1', '4', '8', '2130003', NULL, '- incarcatoare frontale cu cupa;', '2.3.6.6.1'),
  (543, '2', '3', '6', '7', 'NULL', '16', '24', '2130003', NULL, 'Placi turnante pt. intoarcere alocomotivelor.', '2.3.6.7'),
  (544, '2', '3', '6', '8', 'NULL', '8', '12', '2130003', NULL, 'Alte utilaje, instalatii si  echipamente de tran-', '2.3.6.8'),
  (545, '2', '3', '6', '8', '1', '4', '8', '2130003', NULL, '- electro si motostivuitoare;', '2.3.6.8.1'),
  (546, '2', '3', '7', '0', 'NULL', '4', '6', '2130003', NULL, 'Mijloace de transport cu tractiune animala.', '2.3.7'),
  (547, '2', '4', '0', '0', 'NULL', '0', '0', '2130004', NULL, 'Animale si plantatii', '2.4.0'),
  (548, '2', '4', '1', '0', 'NULL', '0', '0', '2130004', NULL, 'Animale.', '2.4.1'),
  (549, '2', '4', '1', '1', 'NULL', '8', '12', '2130004', NULL, 'Cai de reproducere si de munca. Magari si catari.', '2.4.1.1'),
  (550, '2', '4', '1', '2', 'NULL', '5', '9', '2130004', NULL, 'Boi si bivoli de munca; vaci de lapte si tauri pt.', '2.4.1.2'),
  (551, '2', '4', '1', '3', 'NULL', '4', '6', '2130004', NULL, 'Oi, capre si porci pt. reproducere.', '2.4.1.3'),
  (552, '2', '4', '1', '4', 'NULL', '2', '4', '2130004', NULL, 'Pasari de reproducere.', '2.4.1.4'),
  (553, '2', '4', '1', '5', 'NULL', '4', '8', '2130004', NULL, 'Caini de paza si vanatoare.', '2.4.1.5'),
  (554, '2', '4', '1', '6', 'NULL', '4', '6', '2130004', NULL, 'Alte animale necuprinse in cadrul clasei 2.4.1.', '2.4.1.6'),
  (555, '2', '4', '2', '0', 'NULL', '0', '0', '2130004', NULL, 'Plantatii', '2.4.2'),
  (556, '2', '4', '2', '1', 'NULL', '16', '24', '2130004', NULL, 'Plantatii de meri, pruni, gutui, duzi, migdali,', '2.4.2.1'),
  (557, '2', '4', '2', '2', 'NULL', '9', '15', '2130004', NULL, 'Plantatii de ciresi, visini, piersici, aluni si', '2.4.2.2'),
  (558, '2', '4', '2', '3', 'NULL', '24', '36', '2130004', NULL, 'Plantatii de nuci.', '2.4.2.3'),
  (559, '2', '4', '2', '4', 'NULL', '6', '10', '2130004', NULL, 'Plantatii de agrisi, coacazi si trandafiri de dul-', '2.4.2.4'),
  (560, '2', '4', '2', '5', 'NULL', '4', '6', '2130004', NULL, 'Plantatii de zmeura si alti arbusti si subarbusti', '2.4.2.5'),
  (561, '2', '4', '2', '6', 'NULL', '0', '0', '2130004', NULL, 'Plantatii de vita de vie:', '2.4.2.6'),
  (562, '2', '4', '2', '6', '1', '16', '24', '2130004', NULL, '#NAME?', '2.4.2.6.1'),
  (563, '2', '4', '2', '6', '2', '12', '18', '2130004', NULL, '- vii indigene, vii hibride, producatori directi;', '2.4.2.6.2'),
  (564, '2', '4', '2', '7', 'NULL', '13', '21', '2130004', NULL, 'Plantatii de hamei.', '2.4.2.7'),
  (565, '2', '4', '2', '8', 'NULL', '0', '0', '2130004', NULL, 'Plantatii de protectie si de consolidare a terenu-', '2.4.2.8'),
  (566, '2', '4', '2', '8', '1', '50', '70', '2130004', NULL, '- foioase si rasinoase;', '2.4.2.8.1'),
  (567, '2', '4', '2', '8', '2', '24', '36', '2130004', NULL, '- plopi, salcami si salcii', '2.4.2.8.2'),
  (568, '2', '4', '2', '9', 'NULL', '5', '9', '2130004', NULL, 'Rachitarii.', '2.4.2.9'),
  (569, '2', '4', '2', '10', 'NULL', '16', '24', '2130004', NULL, 'Alte plantatii neregasite in cadrul clasei 2.4.2.', '2.4.2.10'),
  (570, '2', '5', '0', '0', 'NULL', '20', '30', NULL, NULL, 'Alte instalatii tehnice, mijloace de transport, a-', '2.5.0'),
  (571, '3', '0', '0', '0', 'NULL', '0', '0', NULL, NULL, 'Mobilier, aparutura birotica, sisteme de protectie', '3'),
  (572, '3', '1', '0', '0', 'NULL', '0', '0', NULL, NULL, 'Mobilier.', '3.1'),
  (573, '3', '1', '1', '0', 'NULL', '9', '15', NULL, NULL, 'Mobilier (inclusiv mobilier comercial si hotelier)', '3.1.1'),
  (574, '3', '1', '1', '1', 'NULL', '3', '5', NULL, NULL, '#NAME?', '3.1.1.1'),
  (575, '3', '1', '2', '0', 'NULL', '2', '4', NULL, NULL, 'Firme, panouri si reclame luminoase.', '3.1.2'),
  (576, '3', '1', '3', '0', 'NULL', '8', '12', NULL, NULL, 'Tablouri, gravuri, decoratiuni interioare, in afa-', '3.1.3'),
  (577, '3', '1', '4', '0', 'NULL', '8', '12', NULL, NULL, 'Inventar spodaresc: tacamuri din metale pretioa-', '3.1.4'),
  (578, '3', '1', '5', '0', 'NULL', '4', '6', NULL, NULL, 'Aparate electrocasnice; aparate radio-receptoare,', '3.1.5'),
  (579, '3', '1', '6', '0', 'NULL', '6', '10', NULL, NULL, 'Alt mobilier neregasit in cadrul subgrupei 3.1.', '3.1.6'),
  (580, '3', '2', '0', '0', 'NULL', '0', '0', NULL, NULL, 'Aparatura birotica.', '3.2'),
  (581, '3', '2', '1', '0', 'NULL', '4', '6', NULL, NULL, 'Masini de scris, de francat, aparate de dictat si', '3.2.1'),
  (582, '3', '2', '2', '0', 'NULL', '3', '5', NULL, NULL, 'Aparate de telecomunicatii pt. birou: aparate te-', '3.2.2'),
  (583, '3', '2', '3', '0', 'NULL', '2', '4', NULL, NULL, 'Masini de numarat si identificat bani.', '3.2.3'),
  (584, '3', '2', '4', '0', 'NULL', '3', '5', NULL, NULL, 'Alta aparatura birotica neregasita in cadrul sub-', '3.2.4'),
  (585, '3', '3', '0', '0', 'NULL', '0', '0', NULL, NULL, 'Sisteme de protectie a valorilor umane si materia-', '3.3'),
  (586, '3', '3', '1', '0', 'NULL', '16', '24', NULL, NULL, 'Echipamente de protectie mecanica - grile, gratare', '3.3.1'),
  (587, '3', '3', '2', '0', 'NULL', '16', '24', NULL, NULL, 'Unitati de depozitare valori si purtatori de date', '3.3.2'),
  (588, '3', '3', '3', '0', 'NULL', '8', '12', NULL, NULL, 'Automate bancare, bancomate.', '3.3.3'),
  (589, '3', '3', '4', '0', 'NULL', '12', '18', NULL, NULL, 'Sisteme de protectie la incendiu (elemente de de-', '3.3.4'),
  (590, '3', '3', '5', '0', 'NULL', '8', '12', NULL, NULL, 'Sisteme pt. identificarea si controlul accesului,', '3.3.5'),
  (591, '3', '3', '6', '0', 'NULL', '12', '18', NULL, NULL, 'Alte sisteme de protectie a valorilor umane si ma-', '3.3.6'),
  (592, '0', '0', '0', '0', 'NULL', '8', '15', NULL, NULL, 'Programe informatice', '0'),
  (593, '2', '1', '6', '1', '2.a', '8', '12', '2130001', NULL, 'a) mediu neutru sau usor coroziv;', '2.1.6.1.2.a'),
  (594, '2', '1', '6', '1', '2.b', '5', '9', '2130001', NULL, 'b) mediu puternic coroziv; fosfatice, a amoniacului, acidului azotic si a ingrasamintelor azotoase; Masini, utilaje si insta-latii specifice producer', '2.1.6.1.2.b'),
  (595, '2', '1', '17', '4', 'a', '16', '24', '2130001', NULL, 'a) mediu neutru sau usor coroziv;', '2.1.17.4.a'),
  (596, '2', '1', '17', '5', 'a', '12', '18', '2130001', NULL, 'a) mediu neutru sau usor coroziv; cadrul clasei 2.1.17. specializate folosite in industrie. lui.Screpere, gredere, buldozere, buldoexcavatoare sapato', '2.1.17.5.a'),
  (597, '4', '1', '0', '0', '0', '0', '0', ' ', ' ', 'Terenuri', '6'),
  (598, '6', '0', '0', '0', '0', '0', '0', ' ', ' ', 'Licente', '6'),
  (599, '5', '0', '0', '0', '0', '0', '0', ' ', ' ', 'Programe Informatice', '5')
ON CONFLICT (id) DO NOTHING;
-- END CLASIFICARE SEED

SELECT setval(pg_get_serial_sequence('asset_classifications', 'id'),
  GREATEST(COALESCE((SELECT max(id) FROM asset_classifications), 1),
    COALESCE(pg_sequence_last_value(pg_get_serial_sequence('asset_classifications', 'id')::regclass), 1)), true);

-- Global units and directed conversions: target quantity = source quantity * factor.
CREATE TABLE IF NOT EXISTS inventory_units (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  id_text text GENERATED ALWAYS AS (id::text) STORED UNIQUE,
  name text NOT NULL CHECK (length(trim(name)) BETWEEN 1 AND 100)
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_inventory_units_name
  ON inventory_units (lower(trim(name)));

CREATE TABLE IF NOT EXISTS inventory_unit_conversions (
  source_unit_id integer NOT NULL REFERENCES inventory_units (id) ON DELETE RESTRICT,
  target_unit_id integer NOT NULL REFERENCES inventory_units (id) ON DELETE RESTRICT,
  factor numeric(28, 12) NOT NULL CHECK (factor > 0),
  PRIMARY KEY (source_unit_id, target_unit_id),
  CHECK (source_unit_id <> target_unit_id)
);

-- -----------------------------------------------------------------------------
-- 3. Assets (the registry itself)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS assets (
  id                 bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  organization_id    uuid NOT NULL REFERENCES organizations (id) ON DELETE RESTRICT,
  inventory_number   text NOT NULL,
  name               text NOT NULL,
  description        text,
  classification     asset_classification NOT NULL,
  status             asset_status NOT NULL DEFAULT 'in_stock',
  acquisition_date   date,
  acquisition_value  numeric(14, 2) NOT NULL DEFAULT 0
                       CHECK (acquisition_value >= 0),
  -- Soft delete: DELETE /api/inventory/assets/{id} flips this to false.
  is_active          boolean NOT NULL DEFAULT true,
  created_at         timestamptz NOT NULL DEFAULT now(),
  updated_at         timestamptz NOT NULL DEFAULT now(),
  CHECK (length(trim(inventory_number)) > 0),
  CHECK (length(trim(name)) > 0)
);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_attribute a
    JOIN pg_constraint c ON c.conrelid = a.attrelid
      AND c.contype = 'p' AND c.conkey = ARRAY[a.attnum]
    WHERE a.attrelid = 'assets'::regclass AND a.attname = 'id'
      AND a.atttypid = 'bigint'::regtype AND a.attidentity = 'a'
      AND NOT a.attisdropped
  ) THEN
    RAISE EXCEPTION 'assets.id must be a bigint GENERATED ALWAYS AS IDENTITY primary key. Existing UUID schemas require a separate migration.';
  END IF;
END;
$$;

-- Recreate the view when dropping unit_code or converting its unit field.
-- Dependencies block the drop, not CASCADE.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_attribute
    WHERE attrelid = to_regclass('asset_registry')
      AND NOT attisdropped
      AND (
        attname = 'unit_code'
        OR (attname = 'unit_of_measure_id' AND atttypid IN
          ('text'::regtype, 'character varying'::regtype))
      )
  ) THEN
    DROP VIEW asset_registry;
  END IF;
END;
$$;

ALTER TABLE assets DROP COLUMN IF EXISTS unit_code;

-- Registru fields are initially nullable because existing assets do not
-- contain this information; depreciation_method is constrained below.
ALTER TABLE assets
  ALTER COLUMN classification DROP NOT NULL,
  ALTER COLUMN status DROP NOT NULL,
  ALTER COLUMN acquisition_value DROP NOT NULL,
  ALTER COLUMN status DROP DEFAULT,
  ALTER COLUMN acquisition_value DROP DEFAULT,
  ADD COLUMN IF NOT EXISTS legacy_asset_id text,
  ADD COLUMN IF NOT EXISTS depreciation_account text,
  ADD COLUMN IF NOT EXISTS physical_stock numeric,
  ADD COLUMN IF NOT EXISTS classification_id integer,
  ADD COLUMN IF NOT EXISTS entry_date date,
  ADD COLUMN IF NOT EXISTS exit_date date,
  ADD COLUMN IF NOT EXISTS department_id text,
  ADD COLUMN IF NOT EXISTS state_id text,
  ADD COLUMN IF NOT EXISTS fixed_asset_account text,
  ADD COLUMN IF NOT EXISTS expense_account text,
  ADD COLUMN IF NOT EXISTS depreciation_duration integer,
  ADD COLUMN IF NOT EXISTS depreciation_method text,
  ADD COLUMN IF NOT EXISTS inventory_value numeric,
  ADD COLUMN IF NOT EXISTS commissioning_date date,
  ADD COLUMN IF NOT EXISTS composed boolean,
  ADD COLUMN IF NOT EXISTS blocked boolean,
  ADD COLUMN IF NOT EXISTS custodian_id text,
  ADD COLUMN IF NOT EXISTS transfer_account text,
  ADD COLUMN IF NOT EXISTS depreciated_value numeric,
  ADD COLUMN IF NOT EXISTS depreciated_months integer,
  ADD COLUMN IF NOT EXISTS monthly_depreciation numeric,
  ADD COLUMN IF NOT EXISTS annual_depreciation numeric,
  ADD COLUMN IF NOT EXISTS in_use boolean,
  ADD COLUMN IF NOT EXISTS category text,
  ADD COLUMN IF NOT EXISTS unit_of_measure_id integer,
  ADD COLUMN IF NOT EXISTS superior_transfer_account text,
  ADD COLUMN IF NOT EXISTS journal_id text,
  ADD COLUMN IF NOT EXISTS transferred_value numeric,
  ADD COLUMN IF NOT EXISTS inventory_object_quantity numeric,
  ADD COLUMN IF NOT EXISTS funding_source_id text;

LOCK TABLE assets IN ACCESS EXCLUSIVE MODE;
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM assets WHERE depreciation_method IS NOT NULL
      AND depreciation_method NOT IN ('Straight-Line', 'Declining Balance', 'Accelerated', 'Units of Production')
  ) THEN
    RAISE EXCEPTION 'Reconcile invalid assets.depreciation_method values before applying this schema.';
  END IF;
END $$;
UPDATE assets SET depreciation_method = 'Straight-Line' WHERE depreciation_method IS NULL;
ALTER TABLE assets
  ALTER COLUMN depreciation_method SET DEFAULT 'Straight-Line',
  ALTER COLUMN depreciation_method SET NOT NULL;
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint
    WHERE conrelid = 'assets'::regclass AND conname = 'ck_assets_depreciation_method') THEN
    ALTER TABLE assets ADD CONSTRAINT ck_assets_depreciation_method
      CHECK (depreciation_method IN ('Straight-Line', 'Declining Balance', 'Accelerated', 'Units of Production'));
  END IF;
END $$;

-- Preserve existing unmatched IDs, while checking new or changed IDs.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'assets'::regclass
      AND conname = 'fk_assets_classification_id'
  ) THEN
    ALTER TABLE assets ADD CONSTRAINT fk_assets_classification_id
      FOREIGN KEY (classification_id) REFERENCES asset_classifications (id)
      ON DELETE RESTRICT NOT VALID;
  END IF;
END;
$$;

-- Convert legacy unit IDs to integer references; clear values without a matching unit.
DO $$
DECLARE
  unit_column_type regtype;
  highest_unit_id bigint;
BEGIN
  LOCK TABLE inventory_units, assets IN ACCESS EXCLUSIVE MODE;
  SELECT atttypid::regtype INTO unit_column_type FROM pg_attribute
    WHERE attrelid = 'assets'::regclass AND attname = 'unit_of_measure_id' AND NOT attisdropped;

  IF unit_column_type = 'text'::regtype THEN
    ALTER TABLE assets DROP CONSTRAINT IF EXISTS fk_assets_unit_of_measure_id;
    UPDATE assets a SET unit_of_measure_id = NULL
    WHERE a.unit_of_measure_id IS NOT NULL AND CASE
      WHEN a.unit_of_measure_id ~ '^[1-9][0-9]{0,9}$' THEN
        a.unit_of_measure_id::numeric <= 2147483647
        AND EXISTS (SELECT 1 FROM inventory_units u WHERE u.id::text = a.unit_of_measure_id)
      ELSE false
    END IS NOT TRUE;
    ALTER TABLE assets ALTER COLUMN unit_of_measure_id TYPE integer
      USING unit_of_measure_id::integer;
  ELSIF unit_column_type IS DISTINCT FROM 'integer'::regtype THEN
    RAISE EXCEPTION 'assets.unit_of_measure_id must be text or integer before migration.';
  END IF;

  UPDATE assets a SET unit_of_measure_id = NULL
  WHERE a.unit_of_measure_id IS NOT NULL
    AND NOT EXISTS (SELECT 1 FROM inventory_units u WHERE u.id = a.unit_of_measure_id);
  ALTER TABLE assets DROP CONSTRAINT IF EXISTS fk_assets_unit_of_measure_id;
  ALTER TABLE assets ADD CONSTRAINT fk_assets_unit_of_measure_id
    FOREIGN KEY (unit_of_measure_id) REFERENCES inventory_units (id)
    ON DELETE RESTRICT;

  SELECT GREATEST(
    COALESCE((SELECT max(id) FROM inventory_units), 0),
    COALESCE(pg_sequence_last_value(pg_get_serial_sequence('inventory_units', 'id')::regclass), 0)
  ) INTO highest_unit_id;
  IF highest_unit_id > 0 THEN
    PERFORM setval(pg_get_serial_sequence('inventory_units', 'id'), highest_unit_id, true);
  END IF;
END;
$$;

CREATE INDEX IF NOT EXISTS idx_assets_classification_id
  ON assets (classification_id);

-- Inventory numbers are unique per organization among active assets, so a
-- disposed asset's number can be audited without blocking reuse policies
-- decided at the application layer.
CREATE UNIQUE INDEX IF NOT EXISTS uq_assets_org_inventory_number
  ON assets (organization_id, lower(inventory_number))
  WHERE is_active;

-- Legacy indexes retained for existing installations.
CREATE INDEX IF NOT EXISTS idx_assets_org_classification
  ON assets (organization_id, classification)
  WHERE is_active;

CREATE INDEX IF NOT EXISTS idx_assets_org_status
  ON assets (organization_id, status)
  WHERE is_active;

DROP TRIGGER IF EXISTS trg_assets_updated_at ON assets;
CREATE TRIGGER trg_assets_updated_at
  BEFORE UPDATE ON assets
  FOR EACH ROW
  EXECUTE FUNCTION set_updated_at();

-- -----------------------------------------------------------------------------
-- 4. Audit log (mirrors admin_audit_log in user_management_schema.sql)
-- -----------------------------------------------------------------------------
-- Expected actions: asset_created, asset_updated, asset_deleted; metadata
-- holds the request payload / changed fields as jsonb.
CREATE TABLE IF NOT EXISTS asset_audit_log (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  asset_id       bigint NOT NULL REFERENCES assets (id) ON DELETE CASCADE,
  actor_user_id  uuid REFERENCES users (id) ON DELETE SET NULL,
  action         text NOT NULL,
  metadata       jsonb,
  created_at     timestamptz NOT NULL DEFAULT now()
);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_attribute
    WHERE attrelid = 'asset_audit_log'::regclass AND attname = 'asset_id'
      AND atttypid = 'bigint'::regtype AND NOT attisdropped
  ) THEN
    RAISE EXCEPTION 'asset_audit_log.asset_id must be bigint. Existing UUID schemas require a separate migration.';
  END IF;
END;
$$;

CREATE INDEX IF NOT EXISTS idx_asset_audit_log_asset
  ON asset_audit_log (asset_id, created_at DESC);

-- -----------------------------------------------------------------------------
-- 5. Registry view (GET /api/inventory/assets)
-- -----------------------------------------------------------------------------
-- One row per active asset; the API exposes the Registru fields.
CREATE OR REPLACE VIEW asset_registry AS
SELECT
  a.id,
  a.organization_id,
  a.inventory_number,
  a.name,
  a.classification,
  a.status,
  a.acquisition_date,
  a.acquisition_value,
  a.created_at,
  a.legacy_asset_id,
  a.depreciation_account,
  a.physical_stock,
  a.classification_id,
  a.entry_date,
  a.exit_date,
  a.department_id,
  a.state_id,
  a.fixed_asset_account,
  a.expense_account,
  a.depreciation_duration,
  a.depreciation_method,
  a.inventory_value,
  a.commissioning_date,
  a.composed,
  a.blocked,
  a.custodian_id,
  a.transfer_account,
  a.depreciated_value,
  a.depreciated_months,
  a.monthly_depreciation,
  a.annual_depreciation,
  a.in_use,
  a.category,
  a.unit_of_measure_id,
  a.superior_transfer_account,
  a.journal_id,
  a.transferred_value,
  a.inventory_object_quantity,
  a.funding_source_id
FROM assets a
WHERE a.is_active;

COMMIT;
