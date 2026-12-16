import i18n from "i18next";
import { initReactI18next } from "react-i18next";

const supportedLanguages = ["en", "ro"] as const;

type SupportedLanguage = (typeof supportedLanguages)[number];

const languageStorageKey = "novavex.language";

function normalizeLanguage(
  language: string | null | undefined,
): SupportedLanguage {
  if (!language) {
    return "en";
  }

  return language.toLowerCase().startsWith("ro") ? "ro" : "en";
}

function getInitialLanguage() {
  if (typeof window === "undefined") {
    return "en";
  }

  return normalizeLanguage(
    window.localStorage.getItem(languageStorageKey) ??
      window.navigator.language,
  );
}

const resources = {
  en: {
    translation: {
      app: {
        name: "Novavex ERP",
        summary:
          "The evolution of financial intelligence: Automated counting, advanced ERP, and cognitive AI.",
      },
      language: {
        label: "Language",
        options: {
          en: "English",
          ro: "Romanian",
        },
      },
      auth: {
        accessDenied: "Access denied",
        noPermission: "You do not have permission to view this area.",
        signIn: {
          eyebrow: "Enterprise sign in",
          title: "Welcome back",
          subtitle:
            "{{summary}} Secure access for your workspace, operations, and ERP modules.",
          description:
            "Use your work email to continue to the operations dashboard.",
          fields: {
            email: "Work email",
            password: "Password",
          },
          placeholders: {
            email: "name@company.com",
            password: "Enter your password",
          },
          actions: {
            rememberMe: "Remember me",
            forgotPassword: "Forgot password?",
            createAccount: "Create account",
            showPassword: "Show",
            hidePassword: "Hide",
            signIn: "Sign in",
            signingIn: "Signing in…",
          },
          signUpPrompt: "Need access for a new team member?",
          footer: {
            support: "Support",
            privacy: "Privacy",
            terms: "Terms",
          },
          highlights: {
            security:
              "Protected by short-lived access tokens and secure refresh cookies.",
            access:
              "Role and attribute-based access keeps sensitive ERP modules restricted.",
            support:
              "Need help signing in? Support resources stay one click away.",
          },
          validation: {
            emailRequired:
              "Enter the email address associated with your workspace.",
            emailInvalid: "Enter a valid work email address.",
            passwordRequired: "Enter your password to continue.",
            passwordLength: "Use at least 8 characters for your password.",
          },
          errors: {
            invalidCredentials:
              "The provided credentials are not valid for this preview environment.",
            generic: "We could not sign you in right now. Please try again.",
          },
          mfa: {
            eyebrow: "Two-factor verification",
            title: "Check your email",
            description:
              "We sent a 6-digit verification code to {{email}}. Enter it below to finish signing in.",
            fields: {
              code: "Verification code",
            },
            placeholders: {
              code: "123456",
            },
            actions: {
              verify: "Verify and sign in",
              verifying: "Verifying…",
              resend: "Resend code",
              resending: "Sending new code…",
              useDifferentAccount: "Use a different account",
            },
            validation: {
              codeRequired: "Enter the 6-digit code sent to your email.",
              codeInvalidFormat: "Enter all 6 digits of the verification code.",
            },
            errors: {
              invalidCode: "That code is incorrect. Please try again.",
              expiredCode:
                "This code has expired. Request a new one and try again.",
              generic:
                "We could not verify your code right now. Please try again.",
            },
            resendSuccess: "We sent you a new verification code.",
          },
        },
        signUp: {
          eyebrow: "Create your workspace account",
          title: "Create an account",
          subtitle: "{{summary}} Set up your workspace access in a few steps.",
          description:
            "Enter your work email and we'll send you a verification code to continue.",
          fields: {
            fullName: "Full name",
            email: "Work email",
            password: "Password",
            confirmPassword: "Confirm password",
          },
          placeholders: {
            fullName: "Jane Doe",
            email: "name@company.com",
            password: "Create a password",
            confirmPassword: "Re-enter your password",
          },
          actions: {
            continue: "Continue",
            sendingCode: "Sending code…",
            signIn: "Sign in",
            goToSignIn: "Go to sign in",
          },
          signInPrompt: "Already have an account?",
          highlights: {
            onboarding:
              "Guided onboarding gets your workspace ready in minutes.",
            security:
              "Protected by short-lived access tokens and secure refresh cookies.",
            support:
              "Need help signing up? Support resources stay one click away.",
          },
          validation: {
            fullNameRequired: "Enter your full name.",
            emailRequired:
              "Enter the email address associated with your workspace.",
            emailInvalid: "Enter a valid work email address.",
            emailAlreadyRegistered:
              "An account with this email already exists.",
            passwordRequired: "Enter a password to continue.",
            passwordLength: "Use at least 8 characters for your password.",
            confirmPasswordRequired: "Confirm your password to continue.",
            confirmPasswordMismatch: "Passwords do not match.",
          },
          errors: {
            emailInUse: "An account with this email already exists.",
            generic:
              "We could not send a verification code right now. Please try again.",
          },
          emailCheck: {
            checking: "Checking email availability\u2026",
            unavailable:
              "We couldn't verify this email right now. You can still continue.",
          },
          mfa: {
            title: "Verify your email",
            description:
              "We sent a 6-digit verification code to {{email}}. Enter it below along with your name and a password to finish creating your account.",
            fields: {
              code: "Verification code",
            },
            placeholders: {
              code: "123456",
            },
            actions: {
              verify: "Verify and create account",
              verifying: "Verifying…",
              resend: "Resend code",
              resending: "Sending new code…",
              useDifferentEmail: "Use a different email",
            },
            validation: {
              codeRequired: "Enter the 6-digit code sent to your email.",
              codeInvalidFormat: "Enter all 6 digits of the verification code.",
            },
            errors: {
              invalidCode: "That code is incorrect. Please try again.",
              expiredCode:
                "This code has expired. Request a new one and try again.",
              generic:
                "We could not verify your code right now. Please try again.",
            },
            resendSuccess: "We sent you a new verification code.",
          },
          success: {
            title: "Account created",
            description: "Your account has been created. You can now sign in.",
          },
        },
      },
      common: {
        minutes: "min",
        permissionGranted: "granted",
        permissionDenied: "denied",
        save: "Save",
        cancel: "Cancel",
        confirm: "Confirm",
        retry: "Retry",
        add: "Add",
        close: "Close",
        loading: "Loading…",
      },
      roles: {
        super_admin: "Super admin",
        cto: "CTO",
        finance_manager: "Finance manager",
        senior_accountant: "Senior accountant",
        junior_accountant: "Junior accountant",
        inventory_manager: "Inventory manager",
        sales_manager: "Sales manager",
      },
      userManagementPage: {
        eyebrow: "src/features/userManagement",
        title: "User management",
        description:
          "Administer the user base: invitations, roles, scopes, organization memberships and account actions.",
        backToDashboard: "Back to dashboard",
        filters: {
          search: "Search",
          searchPlaceholder: "Email or name",
          role: "Role",
          roleAll: "All roles",
          status: "Status",
          statusAll: "All statuses",
          apply: "Apply",
        },
        actions: {
          inviteUser: "Invite user",
        },
        grid: {
          ariaLabel: "User list",
          loading: "Loading users…",
          empty: "No users match your filters.",
          never: "Never",
          columns: {
            email: "Email",
            name: "Name",
            roles: "Roles",
            status: "Status",
            organization: "Primary organization",
            departments: "Departments",
            lastSignIn: "Last sign-in",
          },
        },
        status: {
          active: "Active",
          inactive: "Inactive",
          locked: "Locked",
          invited: "Invited",
        },
        errors: {
          loadFailed: "The user list could not be loaded.",
        },
        invite: {
          title: "Invite user",
          email: "Work email",
          fullName: "Full name",
          roles: "Roles",
          memberships: "Organizations & departments",
          submit: "Send invitation",
          success: "Invitation sent to {{email}}.",
        },
        confirm: {
          deactivateTitle: "Deactivate account",
          deactivateMessage:
            "Deactivate {{name}}? Their sessions will be revoked and they will no longer be able to sign in.",
          revokeTitle: "Revoke sessions",
          revokeMessage:
            "Revoke all active sessions for {{name}}? They will have to sign in again.",
        },
        drawer: {
          ariaLabel: "User detail",
          loading: "Loading…",
          identity: {
            title: "Identity",
            email: "Email",
            created: "Created",
            emailVerified: "Email verified",
            notVerified: "Not verified",
            lastSignIn: "Last sign-in",
            never: "Never",
          },
          status: {
            title: "Account actions",
            activeSessions: "Active sessions",
            activate: "Reactivate",
            activated: "Account reactivated.",
            deactivate: "Deactivate",
            deactivated: "Account deactivated.",
            unlock: "Unlock",
            unlocked: "Account unlocked.",
            sendReset: "Send password reset",
            resetSent: "Password reset email sent.",
            revokeSessions: "Revoke sessions",
            sessionsRevoked: "All sessions were revoked.",
          },
          roles: {
            title: "Roles",
            refreshHint:
              "Role changes take effect at the next token refresh (up to 15 minutes), or immediately after revoking sessions.",
            saved: "Roles updated.",
          },
          attributes: {
            title: "Attributes",
            region: "Region",
            clearance: "Clearance level",
            saved: "Attributes updated.",
          },
          memberships: {
            title: "Organizations & departments",
            none: "No organization memberships yet.",
            addOrganization: "Add organization",
            primary: "Primary",
            remove: "Remove membership",
            lastMembershipHint:
              "A user must belong to at least one organization.",
            saved: "Memberships updated.",
          },
          scopes: {
            title: "Scopes",
            effective: "Effective scopes (roles + overrides)",
            overrides: "Per-user scope overrides",
            saved: "Scope overrides updated.",
          },
          audit: {
            title: "Audit trail",
            empty: "No audit events recorded yet.",
            loadFailed: "The audit trail could not be loaded.",
          },
        },
      },
      organizationPage: {
        eyebrow: "src/features/organization",
        title: "Organization management",
        description:
          "Manage organizations, their multilevel department trees and member rosters.",
        backToDashboard: "Back to dashboard",
        filters: {
          search: "Search",
          searchPlaceholder: "Organization name",
          status: "Status",
          statusAll: "All statuses",
          apply: "Apply",
        },
        actions: {
          newOrganization: "New organization",
          edit: "Edit",
          activate: "Reactivate",
          deactivate: "Deactivate",
        },
        grid: {
          ariaLabel: "Organization list",
          loading: "Loading organizations…",
          empty: "No organizations match your filters.",
          columns: {
            name: "Name",
            region: "Region",
            departments: "Departments",
            members: "Members",
            status: "Status",
          },
        },
        status: {
          active: "Active",
          inactive: "Inactive",
        },
        errors: {
          loadFailed: "The organization list could not be loaded.",
          tenantLoadFailed: "The tenant list could not be loaded.",
        },
        detail: {
          ariaLabel: "Organization detail",
          selectPrompt:
            "Select an organization to see its departments and members.",
          departmentsTitle: "Departments",
          membersTitle: "Members",
        },
        tree: {
          ariaLabel: "Department tree",
          pickerAriaLabel: "Department selection",
          addRoot: "Add top-level department",
          addChild: "Add sub-department",
          rename: "Rename",
          move: "Move",
          deactivate: "Deactivate",
          deactivateBlocked:
            "Departments with members or sub-departments cannot be deactivated.",
          empty: "No departments yet.",
          memberCount_one: "{{count}} member",
          memberCount_other: "{{count}} members",
        },
        dialogs: {
          newOrganization: "New organization",
          editOrganization: "Edit organization",
          organizationName: "Name",
          organizationRegion: "Region",
          tenant: "Tenant",
          newDepartment: "New department",
          renameDepartment: "Rename department",
          departmentName: "Department name",
          moveTitle: 'Move "{{name}}"',
          moveDestination: "New parent",
          moveTopLevel: "Top level (no parent)",
          moveAction: "Move",
        },
        confirm: {
          deactivateOrgTitle: "Deactivate organization",
          deactivateOrgMessage:
            "Deactivate {{name}}? It will no longer be available for new memberships.",
          activateOrgTitle: "Reactivate organization",
          activateOrgMessage: "Reactivate {{name}}?",
          deactivateDeptTitle: "Deactivate department",
          deactivateDeptMessage: "Deactivate the department {{name}}?",
        },
        members: {
          filterLabel: "Department",
          allDepartments: "All departments",
          includeDescendants: "Include sub-departments",
          empty: "No members found.",
        },
      },
      status: {
        ready: "Ready",
        planned: "Planned",
      },
      featureCard: {
        runModule: "Run module",
      },
      inventoryPage: {
        eyebrow: "src/features/inventory",
        title: "Inventory module",
        navigationLabel: "Inventory navigation",
        description:
          "Live preview of the self-contained inventory feature running on its own route.",
        backToDashboard: "Back to dashboard",
        documents: {
          title: "Documents",
          description:
            "Manage document snapshots for the selected organization. Saving a document does not update an asset.",
          id: "ID",
          add: "Add document",
          edit: "Edit document",
          tabs: {
            document: "Document",
            general: "General",
            accounts: "Accounts",
            workplace: "Operation place",
          },
          generalCards: {
            assetDetails: "Asset details",
            otherFields: "Other fields",
          },
          empty: "No documents have been created.",
          loadFailed: "Documents could not be loaded.",
          typesLoadFailed: "Document types could not be loaded.",
          assetsLoadFailed: "Assets could not be loaded.",
          accountsLoadFailed: "Accounts could not be loaded.",
          warehousesLoadFailed: "Warehouses could not be loaded.",
          accountArchived: "archived",
          deleteConfirm: "Delete this document?",
          pdfUpload: "Upload PDF",
          scanTitle: "Scanned document (PDF)",
          scanManage: "Attach / replace PDF",
          scanRemove: "Remove PDF",
          scanNotice:
            "Attach one PDF (maximum 10 MiB) to this saved inventory document. It stays in the database; no OCR or external AI processing is performed. Saving a new file replaces the current attachment.",
          pdfChoose: "Choose a PDF file",
          pdfNotice:
            "The PDF and extracted text will be stored for this organization. Processing sends the text to the configured external service. Upload only documents you are authorized to share. Maximum 10 MiB, 100 pages; scanned pages (max. 20) are read with local OCR.",
          pdfInvalid: "Choose a non-empty PDF file no larger than 10 MiB.",
          pdfProcess: "Upload and process document",
          pdfProcessing: "Processing PDF...",
          pdfSaved:
            "{{fileName}} and its extracted text and JSON were saved (ID: {{id}}). This does not create an inventory document or update assets.",
          fields: {
            assetId: "Asset",
            warehouseId: "Warehouse",
            documentTypeId: "Document type",
            inventoryNumber: "Inventory number",
            classificationId: "Classification ID",
            departmentId: "Department ID",
            depreciationAccount: "Depreciation account",
            inventoryValue: "Inventory value",
            depreciationDuration: "Depreciation duration",
            depreciationMethod: "Depreciation method",
            documentDate: "Document date",
            documentNumber: "Document number",
            extensionDuration: "Extension duration",
            unitCode: "Unit code",
            expenseAccount: "Expense account",
            fixedAssetAccount: "Fixed asset account",
            month: "Month",
            year: "Year",
            monthlyDepreciation: "Monthly depreciation",
            annualDepreciation: "Annual depreciation",
            depreciatedValue: "Depreciated value",
            transferAccount: "Transfer account",
            legacyAssetId: "Workbook asset ID",
            commissioningDate: "Commissioning date",
            composed: "Composed",
            firstYearDepreciation: "First-year depreciation",
            custodianId: "Custodian ID",
            additionalValue: "Additional value",
            depreciatedMonths: "Depreciated months",
            legacyBkId: "Workbook BK ID",
            inUse: "In use",
            category: "Category",
            inventoryObjectQuantity: "Inventory object quantity",
            name: "Name",
            receivingCommission: "Receiving commission",
            unitOfMeasureId: "Unit of measure ID",
            superiorTransferAccount: "Superior transfer account",
            fundingSourceId: "Funding source ID",
            additionalDepreciated: "Additional depreciated",
            additionalRemaining: "Additional remaining",
            deleted: "Workbook deleted flag",
            newInventoryNumber: "New inventory number",
          },
        },
        personnel: {
          title: "Personnel",
          description: "Manage personnel for the selected organization.",
          id: "ID",
          firstName: "First name",
          lastName: "Last name",
          employeeNumber: "Employee number",
          jobTitle: "Job title",
          department: "Department",
          email: "Email",
          phone: "Phone",
          isActive: "Active",
          add: "Add person",
          edit: "Edit person",
          empty: "No personnel have been created.",
          loadFailed: "Personnel could not be loaded.",
          deleteConfirm:
            "Delete this person? Personnel assigned to assets or warehouses cannot be deleted.",
          clear: "Clear custodian",
          open: "Open custodians",
          close: "Close custodians",
        },
        warehouses: {
          title: "Warehouses",
          description:
            "Manage warehouses and their custodians for the selected organization.",
          id: "ID",
          name: "Name",
          code: "Code",
          active: "Active",
          custodianId: "Custodian",
          createdAt: "Created at",
          updatedAt: "Updated at",
          createdBy: "Created by",
          updatedBy: "Updated by",
          add: "Add warehouse",
          edit: "Edit warehouse",
          empty: "No warehouses have been created.",
          loadFailed: "Warehouses could not be loaded.",
          selectCustodian: "Select a custodian",
          noCustodians:
            "Create personnel for this organization before adding a warehouse.",
          inactive: "inactive",
          deleteConfirm:
            "Delete warehouse {{name}}? Warehouses referenced by documents cannot be deleted.",
        },
        locations: {
          title: "Locations",
          description: "Manage inventory locations.",
          id: "ID",
          locationName: "Location name",
          buildingName: "Building",
          floorNumber: "Floor",
          roomNumber: "Room",
          isActive: "Active",
          createdAt: "Created",
          add: "Add location",
          edit: "Edit location",
          empty: "No locations have been created.",
          loadFailed: "Locations could not be loaded.",
          deleteTitle: "Confirm deletion",
          deleteConfirm: "Delete this location?",
        },
        units: {
          title: "Units of measure",
          description: "Manage the units shared by all organizations.",
          id: "ID",
          name: "Name",
          actions: "Actions",
          edit: "Edit",
          delete: "Delete",
          addUnit: "Add unit",
          emptyUnits: "No units of measure have been created.",
          unitsLoadFailed: "Units of measure could not be loaded.",
          conversionsLoadFailed: "Unit conversions could not be loaded.",
          conversions: "Conversions",
          conversionDescription:
            "For each directed conversion, target quantity = source quantity × factor. The reverse conversion must be configured separately.",
          source: "Source unit",
          target: "Target unit",
          selectUnit: "Select a unit",
          factor: "Factor",
          invalidFactor:
            "Use a positive decimal with up to 16 integer and 12 fractional digits.",
          addConversion: "Add conversion",
          emptyConversions: "No conversions have been configured.",
          deleteTitle: "Confirm deletion",
          deleteUnitConfirm:
            "Delete this unit of measure? Units used by assets or conversions cannot be deleted.",
          deleteConversionConfirm: "Delete this conversion?",
          loading: "Loading units...",
          clear: "Clear unit",
          open: "Open units",
          close: "Close units",
        },
        registry: {
          title: "Asset registry",
          description: "Asset register fields based on the Registru worksheet.",
          ariaLabel: "Asset registry",
          addHint: "Use the + button on the table to register a new asset.",
          organization: "Organization",
          selectOrganization: "Select an organization",
          noOrganizations: "You have no active organization memberships.",
          organizationsLoadFailed: "Organizations could not be loaded.",
          exitDateReadOnly: "Read-only",
          classificationsLoadFailed: "Classifications could not be loaded.",
          classificationsLoading: "Loading classifications...",
          classificationsEmpty: "No classifications found",
          clearClassification: "Clear classification",
          openClassifications: "Open classifications",
          closeClassifications: "Close classifications",
          print: {
            action: "Print / Save as PDF",
            preparing: "Preparing print...",
            failed:
              "The asset registry could not be prepared for printing. Please try again.",
          },
          yes: "Yes",
          no: "No",
          unknown: "Not specified",
          depreciationMethods: {
            straightLine: "Straight-Line",
            decliningBalance: "Declining Balance",
            accelerated: "Accelerated",
            unitsOfProduction: "Units of Production",
          },
          fields: {
            inventoryNumber: "Inventory number",
            depreciationAccount: "Depreciation account",
            physicalStock: "Physical stock",
            classificationId: "Classification ID",
            entryDate: "Entry date",
            exitDate: "Exit date",
            departmentId: "Department ID",
            stateId: "Accounting state ID",
            fixedAssetAccount: "Fixed asset account",
            expenseAccount: "Expense account",
            depreciationDuration: "Depreciation duration (months)",
            depreciationMethod: "Depreciation method",
            inventoryValue: "Inventory value",
            commissioningDate: "Commissioning date",
            composed: "Composed",
            blocked: "Blocked",
            custodianId: "Custodian",
            transferAccount: "Transfer account",
            depreciatedValue: "Depreciated value",
            depreciatedMonths: "Depreciated months",
            monthlyDepreciation: "Monthly depreciation",
            annualDepreciation: "Annual depreciation",
            inUse: "In use",
            category: "Category",
            unitOfMeasureId: "Unit of measure",
            superiorTransferAccount: "Superior transfer account",
            journalId: "Journal ID",
            transferredValue: "Incoming transfer value",
            inventoryObjectQuantity: "Inventory object quantity",
            name: "Name",
            fundingSourceId: "Funding source ID",
          },
          createFixedAsset: {
            title: "Add a fixed asset",
            description:
              "Enter the details for a new fixed asset in the selected organization.",
            selectOrganization:
              "Select an organization above to add a fixed asset.",
            submit: "Create fixed asset",
            success:
              "Fixed asset created. Active filters may affect whether it appears in the list.",
          },
          filters: {
            search: "Search",
            searchPlaceholder: "Inventory number or name",
            classification: "Classification",
            classificationAll: "All classifications",
            status: "Status",
            statusAll: "All statuses",
            apply: "Apply",
          },
          grid: {
            columns: {
              inventoryNumber: "Inventory no.",
              name: "Name",
              classification: "Classification",
              status: "Status",
              acquisitionDate: "Acquisition date",
              acquisitionValue: "Value (RON)",
            },
            loading: "Loading assets…",
            empty: "No assets match the current filters.",
            actions: "Actions",
            add: "Add asset",
            edit: "Edit",
            save: "Save",
            cancel: "Cancel",
            delete: "Delete",
            confirmDelete: "Confirm",
            deleteConfirm: 'Delete asset "{{name}}"?',
          },
          classification: {
            fixed_asset: "Fixed asset",
            inventory_object: "Inventory object",
          },
          status: {
            in_stock: "In stock",
            in_use: "In use",
            under_repair: "Under repair",
            disposed: "Disposed",
          },
          errors: {
            loadFailed: "The asset list could not be loaded.",
            validation:
              "The asset was not saved: inventory number, name, and a valid depreciation method are required.",
            depreciationMethod: "Select a valid depreciation method.",
          },
        },
      },
      accountingPage: {
        eyebrow: "src/features/financial",
        title: "Accounting module",
        description:
          "Accounting workflows for invoices and ledger operations will be available here.",
        backToDashboard: "Back to dashboard",
        navigation: {
          label: "Accounting navigation",
          accounts: "Accounts",
          journal: "Journal",
          settings: "Settings",
          reports: "Reports",
        },
      },
      privacyPage: {
        eyebrow: "src/features/authentication",
        title: "Privacy policy",
        description:
          "How Novavex collects, uses, and protects your data across the ERP workspace.",
        back: "Back",
        sections: {
          dataCollection: {
            title: "Data we collect",
            body: "We collect only the account and workspace information needed to operate your ERP modules, such as your name, work email, and role assignments.",
          },
          dataUsage: {
            title: "How we use your data",
            body: "Your data is used to authenticate access, enforce role and attribute-based permissions, and provide the features you request inside the workspace.",
          },
          dataProtection: {
            title: "How we protect your data",
            body: "Access tokens are short-lived and refresh tokens are stored in httpOnly cookies. Data in transit is encrypted and access is restricted by RBAC and ABAC policies.",
          },
          contact: {
            title: "Contact us",
            body: "If you have questions about this policy, reach out through the support resources available from the sign-in page.",
          },
        },
      },
      supportPage: {
        eyebrow: "src/features/authentication",
        title: "Support",
        description:
          "Find answers and get help with your Novavex ERP workspace.",
        back: "Back",
        sections: {
          gettingStarted: {
            title: "Getting started",
            body: 'Sign in with your work email and password. If you don\'t have an account yet, use the "Create account" link on the sign-in page to request access.',
          },
          accountAccess: {
            title: "Account & access",
            body: "Access to ERP modules is controlled by role and attribute-based permissions. If a module looks unavailable, contact your workspace administrator to review your roles.",
          },
          troubleshooting: {
            title: "Troubleshooting",
            body: "If sign-in fails, double-check your email and password, and make sure Caps Lock is off. Sessions use short-lived access tokens, so you may need to sign in again after a period of inactivity.",
          },
          contactSupport: {
            title: "Contact support",
            body: "Still need help? Reach out to your workspace administrator or the Novavex support team for further assistance.",
          },
        },
      },
      directory: {
        assets: "Global static images, icons and other shared files.",
        components: "Reusable UI building blocks shared across modules.",
        config: "Application-wide configuration and architecture metadata.",
        context: "Global React contexts such as auth or theme state.",
        features: "Self-contained ERP domains that behave like mini apps.",
        hooks: "Reusable hooks that keep view components light.",
        lib: "Library integration points such as API clients or query setup.",
        providers: "Top-level providers that compose global application state.",
        routes: "Application routing entry points and route composition.",
        services:
          "Cross-feature service functions when a module should not own them.",
        types: "Global TypeScript contracts shared across features.",
        utils: "Pure helper functions reused in multiple areas.",
      },
      modules: {
        dashboard: {
          name: "Dashboard",
          description:
            "Entry area that aggregates KPIs, notifications, and global ERP navigation.",
        },
        financial: {
          name: "Accounting",
          description:
            "Accounting, invoices, and ledger flows isolated from other domains.",
        },
        inventory: {
          name: "Inventory",
          description:
            "Self-contained stock and warehouse workflows with their own API, hooks, and types.",
        },
        crm: {
          name: "CRM",
          description:
            "Customer records, pipeline stages, and commercial follow-up workflows.",
        },
      },
      dashboard: {
        hero: {
          eyebrow: "Basic structure",
          tags: [
            "Feature-driven modules",
            "Bulletproof React principles",
            "Strict TypeScript + path aliases",
          ],
        },
        sidenav: {
          ariaLabel: "Dashboard navigation",
          noRoles: "No roles granted yet",
          nav: {
            dashboard: "Dashboard",
            inventory: "Inventory",
            accounting: "Accounting",
            users: "Users",
            organizations: "Organizations",
            crm: "CRM",
            support: "Support",
            privacy: "Privacy",
            signOut: "Sign out",
          },
        },
        stats: {
          modules: {
            label: "Feature modules",
            helper: "{{ready}} ready · {{planned}} planned",
          },
          scopes: {
            label: "Granted scopes",
            helper: "Scopes available to this session",
          },
          session: {
            label: "Session TTL",
          },
          roles: {
            label: "Assigned roles",
            helperEmpty: "No roles granted yet",
          },
        },
        charts: {
          moduleStatus: {
            title: "Module status breakdown",
            description: "Ready vs. planned feature modules.",
          },
          activity: {
            title: "Access activity",
            description: "Representative trend (placeholder, not live data).",
          },
        },
        security: {
          title: "Enterprise security baseline",
          authProvider: "Auth provider:",
          accessTokenTtl: "Access token TTL:",
          refreshToken: "Refresh token:",
          signedInAs: "Signed in as",
          withRoles: "with role(s)",
          authorizationModel: "Authorization model:",
          inventoryWritePermission: "Inventory write permission:",
          rbacAbac: "(RBAC + ABAC)",
        },
        layout: {
          title: "Recommended src layout",
          description:
            "Each directory now has a dedicated home in the codebase.",
        },
        featureModules: {
          title: "ERP feature modules",
          description:
            "Each domain is treated as a mini application with a small public contract exposed through its barrel export.",
        },
        grid: {
          title: "Feature modules (Grid component)",
          description:
            "Same module data rendered through the reusable Grid component, driven by a column description array.",
          columns: {
            module: "Module",
            alias: "Alias",
            path: "Path",
            status: "Status",
            route: "Route",
          },
          noRoute: "—",
          actions: {
            header: "Actions",
            add: "Add",
            edit: "Edit",
            delete: "Delete",
            save: "Save",
            cancelForm: "Cancel",
            fieldName: "Module name",
            fieldDescription: "Module description",
            newModuleName: "New module",
            confirmDelete: 'Delete the "{{name}}" module?',
          },
        },
        inventory: {
          title: "Inventory feature anatomy",
          description:
            "The inventory module is the reference implementation for a self-contained feature.",
          previewEyebrow: "api/ + hooks/ + utils/",
          previewTitle: "Inventory feature preview",
          totalItems: "Total items",
          lowStock: "Low stock",
          warehouses: "Warehouses",
          healthyStock: "Healthy stock levels",
          replenishStock_one: "{{count}} item needs replenishment",
          replenishStock_other: "{{count}} items need replenishment",
        },
        rules: {
          title: "Golden rules",
          items: [
            "Use @/ imports instead of fragile relative paths.",
            "Keep business logic inside hooks, APIs, and utilities instead of JSX.",
            "Export only the public API of each feature through its barrel file.",
            "Reserve shared state for providers and cross-feature concerns.",
          ],
        },
        snapshot: {
          title: "Module snapshot",
          description: "Representative ERP domains available for extension.",
        },
      },
    },
  },
  ro: {
    translation: {
      app: {
        name: "ERP Novavex",
        summary:
          "Evoluția inteligenței financiare: Calcul automatizat, ERP avansat și AI cognitiv.",
      },
      language: {
        label: "Limbă",
        options: {
          en: "Engleză",
          ro: "Română",
        },
      },
      auth: {
        accessDenied: "Acces refuzat",
        noPermission: "Nu ai permisiunea să vizualizezi această zonă.",
        signIn: {
          eyebrow: "Autentificare enterprise",
          title: "Bine ai revenit",
          subtitle: "{{summary}}",
          description:
            "Folosește emailul de serviciu pentru a continua către dashboard-ul operațional.",
          fields: {
            email: "Email de serviciu",
            password: "Parolă",
          },
          placeholders: {
            email: "nume@companie.com",
            password: "Introdu parola",
          },
          actions: {
            rememberMe: "Ține-mă minte",
            forgotPassword: "Ai uitat parola?",
            createAccount: "Creează cont",
            showPassword: "Arată",
            hidePassword: "Ascunde",
            signIn: "Autentificare",
            signingIn: "Se autentifică…",
          },
          signUpPrompt: "Ai nevoie de acces pentru un coleg nou?",
          footer: {
            support: "Suport",
            privacy: "Confidențialitate",
            terms: "Termeni",
          },
          highlights: {
            security:
              "Protejat prin tokenuri de acces cu durată scurtă și cookie-uri securizate de refresh.",
            access:
              "Accesul bazat pe roluri și atribute limitează modulele ERP sensibile.",
            support:
              "Ai nevoie de ajutor la autentificare? Resursele de suport sunt la un click distanță.",
          },
          validation: {
            emailRequired:
              "Introdu adresa de email asociată workspace-ului tău.",
            emailInvalid: "Introdu o adresă de email de serviciu validă.",
            passwordRequired: "Introdu parola pentru a continua.",
            passwordLength: "Folosește cel puțin 8 caractere pentru parolă.",
          },
          errors: {
            invalidCredentials:
              "Credențialele introduse nu sunt valide pentru acest mediu preview.",
            generic: "Autentificarea nu a reușit momentan. Încearcă din nou.",
          },
          mfa: {
            eyebrow: "Verificare în doi pași",
            title: "Verifică-ți emailul",
            description:
              "Am trimis un cod de verificare din 6 cifre la {{email}}. Introdu-l mai jos pentru a finaliza autentificarea.",
            fields: {
              code: "Cod de verificare",
            },
            placeholders: {
              code: "123456",
            },
            actions: {
              verify: "Verifică și autentifică-te",
              verifying: "Se verifică…",
              resend: "Retrimite codul",
              resending: "Se trimite un cod nou…",
              useDifferentAccount: "Folosește alt cont",
            },
            validation: {
              codeRequired: "Introdu codul din 6 cifre trimis pe email.",
              codeInvalidFormat:
                "Introdu toate cele 6 cifre ale codului de verificare.",
            },
            errors: {
              invalidCode: "Codul introdus este incorect. Încearcă din nou.",
              expiredCode:
                "Codul a expirat. Solicită unul nou și încearcă din nou.",
              generic:
                "Codul nu a putut fi verificat momentan. Încearcă din nou.",
            },
            resendSuccess: "Ți-am trimis un cod de verificare nou.",
          },
        },
        signUp: {
          eyebrow: "Creează contul pentru workspace-ul tău",
          title: "Creează un cont",
          subtitle:
            "{{summary}} Configurează accesul la workspace în câțiva pași.",
          description:
            "Introdu emailul tău de serviciu și îți vom trimite un cod de verificare pentru a continua.",
          fields: {
            fullName: "Nume complet",
            email: "Email de serviciu",
            password: "Parolă",
            confirmPassword: "Confirmă parola",
          },
          placeholders: {
            fullName: "Ion Popescu",
            email: "nume@companie.com",
            password: "Creează o parolă",
            confirmPassword: "Reintrodu parola",
          },
          actions: {
            continue: "Continuă",
            sendingCode: "Se trimite codul…",
            signIn: "Autentificare",
            goToSignIn: "Mergi la autentificare",
          },
          signInPrompt: "Ai deja un cont?",
          highlights: {
            onboarding:
              "Onboarding-ul ghidat pregătește workspace-ul tău în câteva minute.",
            security:
              "Protejat prin tokenuri de acces cu durată scurtă și cookie-uri securizate de refresh.",
            support:
              "Ai nevoie de ajutor la înregistrare? Resursele de suport sunt la un click distanță.",
          },
          validation: {
            fullNameRequired: "Introdu numele tău complet.",
            emailRequired:
              "Introdu adresa de email asociată workspace-ului tău.",
            emailInvalid: "Introdu o adresă de email de serviciu validă.",
            emailAlreadyRegistered: "Există deja un cont cu acest email.",
            passwordRequired: "Introdu o parolă pentru a continua.",
            passwordLength: "Folosește cel puțin 8 caractere pentru parolă.",
            confirmPasswordRequired: "Confirmă parola pentru a continua.",
            confirmPasswordMismatch: "Parolele nu coincid.",
          },
          errors: {
            emailInUse: "Există deja un cont cu acest email.",
            generic:
              "Codul de verificare nu a putut fi trimis momentan. Încearcă din nou.",
          },
          emailCheck: {
            checking: "Se verifică disponibilitatea emailului\u2026",
            unavailable:
              "Nu am putut verifica acest email momentan. Poți continua totuși.",
          },
          mfa: {
            title: "Verifică-ți emailul",
            description:
              "Am trimis un cod de verificare din 6 cifre la {{email}}. Introdu-l mai jos, împreună cu numele tău și o parolă, pentru a finaliza crearea contului.",
            fields: {
              code: "Cod de verificare",
            },
            placeholders: {
              code: "123456",
            },
            actions: {
              verify: "Verifică și creează contul",
              verifying: "Se verifică…",
              resend: "Retrimite codul",
              resending: "Se trimite un cod nou…",
              useDifferentEmail: "Folosește alt email",
            },
            validation: {
              codeRequired: "Introdu codul din 6 cifre trimis pe email.",
              codeInvalidFormat:
                "Introdu toate cele 6 cifre ale codului de verificare.",
            },
            errors: {
              invalidCode: "Codul introdus este incorect. Încearcă din nou.",
              expiredCode:
                "Codul a expirat. Solicită unul nou și încearcă din nou.",
              generic:
                "Codul nu a putut fi verificat momentan. Încearcă din nou.",
            },
            resendSuccess: "Ți-am trimis un cod de verificare nou.",
          },
          success: {
            title: "Cont creat",
            description: "Contul tău a fost creat. Te poți autentifica acum.",
          },
        },
      },
      common: {
        minutes: "min",
        permissionGranted: "permis",
        permissionDenied: "refuzat",
        save: "Salvează",
        cancel: "Anulează",
        confirm: "Confirmă",
        retry: "Reîncearcă",
        add: "Adaugă",
        close: "Închide",
        loading: "Se încarcă…",
      },
      roles: {
        super_admin: "Super administrator",
        cto: "CTO",
        finance_manager: "Manager financiar",
        senior_accountant: "Contabil senior",
        junior_accountant: "Contabil junior",
        inventory_manager: "Manager de inventar",
        sales_manager: "Manager de vânzări",
      },
      userManagementPage: {
        eyebrow: "src/features/userManagement",
        title: "Administrare utilizatori",
        description:
          "Administrează utilizatorii: invitații, roluri, permisiuni, apartenențe la organizații și acțiuni asupra conturilor.",
        backToDashboard: "Înapoi la tabloul de bord",
        filters: {
          search: "Căutare",
          searchPlaceholder: "E-mail sau nume",
          role: "Rol",
          roleAll: "Toate rolurile",
          status: "Stare",
          statusAll: "Toate stările",
          apply: "Aplică",
        },
        actions: {
          inviteUser: "Invită utilizator",
        },
        grid: {
          ariaLabel: "Lista utilizatorilor",
          loading: "Se încarcă utilizatorii…",
          empty: "Niciun utilizator nu corespunde filtrelor.",
          never: "Niciodată",
          columns: {
            email: "E-mail",
            name: "Nume",
            roles: "Roluri",
            status: "Stare",
            organization: "Organizație principală",
            departments: "Departamente",
            lastSignIn: "Ultima autentificare",
          },
        },
        status: {
          active: "Activ",
          inactive: "Inactiv",
          locked: "Blocat",
          invited: "Invitat",
        },
        errors: {
          loadFailed: "Lista utilizatorilor nu a putut fi încărcată.",
        },
        invite: {
          title: "Invită utilizator",
          email: "E-mail de serviciu",
          fullName: "Nume complet",
          roles: "Roluri",
          memberships: "Organizații și departamente",
          submit: "Trimite invitația",
          success: "Invitația a fost trimisă către {{email}}.",
        },
        confirm: {
          deactivateTitle: "Dezactivare cont",
          deactivateMessage:
            "Dezactivezi contul {{name}}? Sesiunile vor fi revocate și autentificarea nu va mai fi posibilă.",
          revokeTitle: "Revocare sesiuni",
          revokeMessage:
            "Revoci toate sesiunile active pentru {{name}}? Va fi necesară o nouă autentificare.",
        },
        drawer: {
          ariaLabel: "Detalii utilizator",
          loading: "Se încarcă…",
          identity: {
            title: "Identitate",
            email: "E-mail",
            created: "Creat",
            emailVerified: "E-mail verificat",
            notVerified: "Neverificat",
            lastSignIn: "Ultima autentificare",
            never: "Niciodată",
          },
          status: {
            title: "Acțiuni asupra contului",
            activeSessions: "Sesiuni active",
            activate: "Reactivează",
            activated: "Contul a fost reactivat.",
            deactivate: "Dezactivează",
            deactivated: "Contul a fost dezactivat.",
            unlock: "Deblochează",
            unlocked: "Contul a fost deblocat.",
            sendReset: "Trimite resetare parolă",
            resetSent: "E-mailul de resetare a parolei a fost trimis.",
            revokeSessions: "Revocă sesiunile",
            sessionsRevoked: "Toate sesiunile au fost revocate.",
          },
          roles: {
            title: "Roluri",
            refreshHint:
              "Modificările de rol se aplică la următoarea reîmprospătare a token-ului (până la 15 minute) sau imediat după revocarea sesiunilor.",
            saved: "Rolurile au fost actualizate.",
          },
          attributes: {
            title: "Atribute",
            region: "Regiune",
            clearance: "Nivel de acces",
            saved: "Atributele au fost actualizate.",
          },
          memberships: {
            title: "Organizații și departamente",
            none: "Nicio apartenență la organizații încă.",
            addOrganization: "Adaugă organizație",
            primary: "Principală",
            remove: "Elimină apartenența",
            lastMembershipHint:
              "Un utilizator trebuie să aparțină cel puțin unei organizații.",
            saved: "Apartenențele au fost actualizate.",
          },
          scopes: {
            title: "Permisiuni",
            effective: "Permisiuni efective (roluri + suplimentări)",
            overrides: "Permisiuni suplimentare per utilizator",
            saved: "Permisiunile suplimentare au fost actualizate.",
          },
          audit: {
            title: "Jurnal de audit",
            empty: "Niciun eveniment de audit înregistrat încă.",
            loadFailed: "Jurnalul de audit nu a putut fi încărcat.",
          },
        },
      },
      organizationPage: {
        eyebrow: "src/features/organization",
        title: "Administrare organizații",
        description:
          "Gestionează organizațiile, arborii lor de departamente pe mai multe niveluri și listele de membri.",
        backToDashboard: "Înapoi la tabloul de bord",
        filters: {
          search: "Căutare",
          searchPlaceholder: "Numele organizației",
          status: "Stare",
          statusAll: "Toate stările",
          apply: "Aplică",
        },
        actions: {
          newOrganization: "Organizație nouă",
          edit: "Editează",
          activate: "Reactivează",
          deactivate: "Dezactivează",
        },
        grid: {
          ariaLabel: "Lista organizațiilor",
          loading: "Se încarcă organizațiile…",
          empty: "Nicio organizație nu corespunde filtrelor.",
          columns: {
            name: "Nume",
            region: "Regiune",
            departments: "Departamente",
            members: "Membri",
            status: "Stare",
          },
        },
        status: {
          active: "Activă",
          inactive: "Inactivă",
        },
        errors: {
          loadFailed: "Lista organizațiilor nu a putut fi încărcată.",
          tenantLoadFailed: "Lista entităților nu a putut fi încărcată.",
        },
        detail: {
          ariaLabel: "Detalii organizație",
          selectPrompt:
            "Selectează o organizație pentru a vedea departamentele și membrii săi.",
          departmentsTitle: "Departamente",
          membersTitle: "Membri",
        },
        tree: {
          ariaLabel: "Arborele departamentelor",
          pickerAriaLabel: "Selecția departamentelor",
          addRoot: "Adaugă departament de nivel superior",
          addChild: "Adaugă subdepartament",
          rename: "Redenumește",
          move: "Mută",
          deactivate: "Dezactivează",
          deactivateBlocked:
            "Departamentele cu membri sau subdepartamente nu pot fi dezactivate.",
          empty: "Niciun departament încă.",
          memberCount_one: "{{count}} membru",
          memberCount_few: "{{count}} membri",
          memberCount_other: "{{count}} de membri",
        },
        dialogs: {
          newOrganization: "Organizație nouă",
          editOrganization: "Editare organizație",
          organizationName: "Nume",
          organizationRegion: "Regiune",
          tenant: "Entitate",
          newDepartment: "Departament nou",
          renameDepartment: "Redenumire departament",
          departmentName: "Numele departamentului",
          moveTitle: 'Mutare "{{name}}"',
          moveDestination: "Noul părinte",
          moveTopLevel: "Nivel superior (fără părinte)",
          moveAction: "Mută",
        },
        confirm: {
          deactivateOrgTitle: "Dezactivare organizație",
          deactivateOrgMessage:
            "Dezactivezi {{name}}? Nu va mai fi disponibilă pentru apartenențe noi.",
          activateOrgTitle: "Reactivare organizație",
          activateOrgMessage: "Reactivezi {{name}}?",
          deactivateDeptTitle: "Dezactivare departament",
          deactivateDeptMessage: "Dezactivezi departamentul {{name}}?",
        },
        members: {
          filterLabel: "Departament",
          allDepartments: "Toate departamentele",
          includeDescendants: "Include subdepartamentele",
          empty: "Niciun membru găsit.",
        },
      },
      status: {
        ready: "Pregătit",
        planned: "Planificat",
      },
      featureCard: {
        runModule: "Rulează modulul",
      },
      inventoryPage: {
        eyebrow: "src/features/inventory",
        title: "Modul de inventar",
        navigationLabel: "Navigare inventar",
        description:
          "Previzualizare live a funcționalității de inventar, care rulează pe propria rută.",
        backToDashboard: "Înapoi la tablou de bord",
        documents: {
          title: "Documente",
          description:
            "Gestionează datele documentelor organizației selectate. Salvarea nu modifică activul.",
          id: "ID",
          add: "Adaugă document",
          edit: "Editează documentul",
          tabs: {
            document: "Document",
            general: "General",
            accounts: "Conturi",
            workplace: "Loc de funcționare",
          },
          generalCards: {
            assetDetails: "Detalii despre activ",
            otherFields: "Alte câmpuri",
          },
          empty: "Nu au fost create documente.",
          loadFailed: "Documentele nu au putut fi încărcate.",
          typesLoadFailed: "Tipurile de document nu au putut fi încărcate.",
          assetsLoadFailed: "Activele nu au putut fi încărcate.",
          accountsLoadFailed: "Conturile nu au putut fi încărcate.",
          warehousesLoadFailed: "Depozitele nu au putut fi încărcate.",
          accountArchived: "arhivat",
          deleteConfirm: "Ștergi acest document?",
          pdfUpload: "Încarcă PDF",
          scanTitle: "Document scanat (PDF)",
          scanManage: "Atașează / înlocuiește PDF",
          scanRemove: "Elimină PDF",
          scanNotice:
            "Atașează un PDF (maximum 10 MiB) la acest document de inventar salvat. Fișierul rămâne în baza de date, fără OCR sau procesare AI externă. Salvarea unui fișier nou înlocuiește atașamentul curent.",
          pdfChoose: "Alege un fișier PDF",
          pdfNotice:
            "PDF-ul și textul extras vor fi salvate pentru această organizație. Procesarea trimite textul către serviciul Ollama configurat, care poate fi extern. Încarcă doar documente pe care ai dreptul să le partajezi. Maximum 10 MiB, 100 de pagini; paginile scanate (max. 20) sunt citite cu OCR local.",
          pdfInvalid: "Alege un PDF nevid de maximum 10 MiB.",
          pdfProcess: "Încarcă și procesează documentul",
          pdfProcessing: "Se procesează PDF-ul...",
          pdfSaved:
            "{{fileName}}, textul extras și JSON-ul au fost salvate (ID: {{id}}). Nu se creează un document de inventar și nu se modifică activele.",
          fields: {
            assetId: "Item",
            warehouseId: "Depozit",
            documentTypeId: "Tip document",
            inventoryNumber: "Număr inventar",
            classificationId: "ID clasificare",
            departmentId: "ID departament",
            depreciationAccount: "Cont amortizare",
            inventoryValue: "Valoare inventar",
            depreciationDuration: "Durată amortizare",
            depreciationMethod: "Regim amortizare",
            documentDate: "Data documentului",
            documentNumber: "Număr document",
            extensionDuration: "Durată extindere",
            unitCode: "Cod unitate",
            expenseAccount: "Cont cheltuială",
            fixedAssetAccount: "Cont imobilizare",
            month: "Luna",
            year: "Anul",
            monthlyDepreciation: "Amortizare lunară",
            annualDepreciation: "Amortizare anuală",
            depreciatedValue: "Valoare amortizată",
            transferAccount: "Cont transfer",
            legacyAssetId: "ID mijloc fix din registru",
            commissioningDate: "Punere în funcțiune",
            composed: "Compus",
            firstYearDepreciation: "Amortizare primul an",
            custodianId: "ID gestionar",
            additionalValue: "Valoare suplimentară",
            depreciatedMonths: "Luni amortizate",
            legacyBkId: "ID BK din registru",
            inUse: "În folosință",
            category: "Categorie",
            inventoryObjectQuantity: "Cantitate obiecte inventar",
            name: "Denumire",
            receivingCommission: "Comisia de recepție",
            unitOfMeasureId: "ID unitate măsură",
            superiorTransferAccount: "Cont transfer superior",
            fundingSourceId: "ID sursă finanțare",
            additionalDepreciated: "Amortizat suplimentar",
            additionalRemaining: "Rămas suplimentar",
            deleted: "Indicator șters din registru",
            newInventoryNumber: "Număr inventar nou",
          },
        },
        personnel: {
          title: "Personal",
          description: "Gestionează personalul organizației selectate.",
          id: "ID",
          firstName: "Prenume",
          lastName: "Nume",
          employeeNumber: "Număr angajat",
          jobTitle: "Funcție",
          department: "Departament",
          email: "Email",
          phone: "Telefon",
          isActive: "Activ",
          add: "Adaugă persoană",
          edit: "Editează persoana",
          empty: "Nu au fost adăugate persoane.",
          loadFailed: "Personalul nu a putut fi încărcat.",
          deleteConfirm:
            "Ștergi această persoană? Persoanele atribuite activelor sau depozitelor nu pot fi șterse.",
          clear: "Șterge gestionarul",
          open: "Deschide gestionarii",
          close: "Închide gestionarii",
        },
        warehouses: {
          title: "Depozite",
          description:
            "Gestionează depozitele și gestionarii organizației selectate.",
          id: "ID",
          name: "Denumire",
          code: "Cod",
          active: "Activ",
          custodianId: "Gestionar",
          createdAt: "Creat la",
          updatedAt: "Actualizat la",
          createdBy: "Creat de",
          updatedBy: "Actualizat de",
          add: "Adaugă depozit",
          edit: "Editează depozitul",
          empty: "Nu au fost create depozite.",
          loadFailed: "Depozitele nu au putut fi încărcate.",
          selectCustodian: "Selectează un gestionar",
          noCustodians:
            "Adaugă personal pentru această organizație înainte de a crea un depozit.",
          inactive: "inactiv",
          deleteConfirm:
            "Ștergi depozitul {{name}}? Depozitele referite de documente nu pot fi șterse.",
        },
        locations: {
          title: "Locații",
          description: "Gestionează locațiile de inventar.",
          id: "ID",
          locationName: "Denumire locație",
          buildingName: "Clădire",
          floorNumber: "Etaj",
          roomNumber: "Cameră",
          isActive: "Activă",
          createdAt: "Creată la",
          add: "Adaugă locație",
          edit: "Editează locația",
          empty: "Nu au fost create locații.",
          loadFailed: "Locațiile nu au putut fi încărcate.",
          deleteTitle: "Confirmă ștergerea",
          deleteConfirm: "Ștergi această locație?",
        },
        units: {
          title: "Unități de măsură",
          description: "Gestionează unitățile comune tuturor organizațiilor.",
          id: "ID",
          name: "Denumire",
          actions: "Acțiuni",
          edit: "Editează",
          delete: "Șterge",
          addUnit: "Adaugă unitate",
          emptyUnits: "Nu au fost create unități de măsură.",
          unitsLoadFailed: "Unitățile de măsură nu au putut fi încărcate.",
          conversionsLoadFailed:
            "Conversiile unităților nu au putut fi încărcate.",
          conversions: "Conversii",
          conversionDescription:
            "Pentru fiecare conversie direcționată, cantitatea țintă = cantitatea sursă × factorul. Conversia inversă se configurează separat.",
          source: "Unitate sursă",
          target: "Unitate țintă",
          selectUnit: "Selectează o unitate",
          factor: "Factor",
          invalidFactor:
            "Folosește un număr zecimal pozitiv cu maximum 16 cifre întregi și 12 zecimale.",
          addConversion: "Adaugă conversie",
          emptyConversions: "Nu au fost configurate conversii.",
          deleteTitle: "Confirmă ștergerea",
          deleteUnitConfirm:
            "Ștergi această unitate de măsură? Unitățile utilizate de active sau conversii nu pot fi șterse.",
          deleteConversionConfirm: "Ștergi această conversie?",
          loading: "Se încarcă unitățile...",
          clear: "Șterge unitatea",
          open: "Deschide unitățile",
          close: "Închide unitățile",
        },
        registry: {
          title: "Registrul activelor",
          description:
            "Câmpurile registrului de active bazate pe foaia Registru.",
          ariaLabel: "Registrul activelor",
          addHint:
            "Folosește butonul + de pe tabel pentru a înregistra un activ nou.",
          organization: "Organizație",
          selectOrganization: "Selectează o organizație",
          noOrganizations: "Nu ai apartenențe active la organizații.",
          organizationsLoadFailed: "Organizațiile nu au putut fi încărcate.",
          exitDateReadOnly: "Doar pentru citire",
          classificationsLoadFailed: "Clasificările nu au putut fi încărcate.",
          classificationsLoading: "Se încarcă clasificările...",
          classificationsEmpty: "Nu s-au găsit clasificări",
          clearClassification: "Șterge clasificarea",
          openClassifications: "Deschide clasificările",
          closeClassifications: "Închide clasificările",
          print: {
            action: "Tipărește / Salvează ca PDF",
            preparing: "Se pregătește tipărirea...",
            failed:
              "Registrul activelor nu a putut fi pregătit pentru tipărire. Încearcă din nou.",
          },
          yes: "Da",
          no: "Nu",
          unknown: "Nespecificat",
          depreciationMethods: {
            straightLine: "Liniară",
            decliningBalance: "Degresivă",
            accelerated: "Accelerată",
            unitsOfProduction: "Unități de producție",
          },
          fields: {
            inventoryNumber: "Număr inventar",
            depreciationAccount: "Cont amortizare",
            physicalStock: "Stoc faptic",
            classificationId: "ID clasificare",
            entryDate: "Data intrării",
            exitDate: "Data ieșirii",
            departmentId: "ID departament",
            stateId: "ID stare contabilă",
            fixedAssetAccount: "Cont imobilizare",
            expenseAccount: "Cont cheltuială",
            depreciationDuration: "Durata amortizării (luni)",
            depreciationMethod: "Regim amortizare",
            inventoryValue: "Valoare inventar",
            commissioningDate: "Punere în funcțiune",
            composed: "Compus",
            blocked: "Blocat",
            custodianId: "Gestionar",
            transferAccount: "Cont transfer",
            depreciatedValue: "Valoare amortizată",
            depreciatedMonths: "Luni amortizate",
            monthlyDepreciation: "Amortizare lunară",
            annualDepreciation: "Amortizare anuală",
            inUse: "În folosință",
            category: "Categorie",
            unitOfMeasureId: "Unitate de măsură",
            superiorTransferAccount: "Cont transfer for superior",
            journalId: "ID jurnal",
            transferredValue: "Valoare intrată prin transfer",
            inventoryObjectQuantity: "Cantitate obiecte inventar",
            name: "Denumire",
            fundingSourceId: "ID sursă finanțare",
          },
          createFixedAsset: {
            title: "Adaugă un mijloc fix",
            description:
              "Introdu detaliile unui mijloc fix nou pentru organizația selectată.",
            selectOrganization:
              "Selectează o organizație mai sus pentru a adăuga un mijloc fix.",
            submit: "Creează mijlocul fix",
            success:
              "Mijlocul fix a fost creat. Filtrele active pot afecta afișarea lui în listă.",
          },
          filters: {
            search: "Căutare",
            searchPlaceholder: "Număr de inventar sau denumire",
            classification: "Clasificare",
            classificationAll: "Toate clasificările",
            status: "Stare",
            statusAll: "Toate stările",
            apply: "Aplică",
          },
          grid: {
            columns: {
              inventoryNumber: "Nr. inventar",
              name: "Denumire",
              classification: "Clasificare",
              status: "Stare",
              acquisitionDate: "Data achiziției",
              acquisitionValue: "Valoare (RON)",
            },
            loading: "Se încarcă activele…",
            empty: "Niciun activ nu corespunde filtrelor curente.",
            actions: "Acțiuni",
            add: "Adaugă activ",
            edit: "Editează",
            save: "Salvează",
            cancel: "Renunță",
            delete: "Șterge",
            confirmDelete: "Confirmă",
            deleteConfirm: "Ștergi activul „{{name}}”?",
          },
          classification: {
            fixed_asset: "Mijloc fix",
            inventory_object: "Obiect de inventar",
          },
          status: {
            in_stock: "În stoc",
            in_use: "În folosință",
            under_repair: "În reparație",
            disposed: "Casat",
          },
          errors: {
            loadFailed: "Lista activelor nu a putut fi încărcată.",
            validation:
              "Activul nu a fost salvat: numărul de inventar, denumirea și un regim de amortizare valid sunt obligatorii.",
            depreciationMethod: "Selectează un regim de amortizare valid.",
          },
        },
      },
      accountingPage: {
        eyebrow: "src/features/financial",
        title: "Modul de contabilitate",
        description:
          "Fluxurile contabile pentru facturi și operațiuni de registru vor fi disponibile aici.",
        backToDashboard: "Înapoi la tabloul de bord",
        navigation: {
          label: "Navigare contabilitate",
          accounts: "Conturi",
          journal: "Jurnal",
          settings: "Setări",
          reports: "Rapoarte",
        },
      },
      privacyPage: {
        eyebrow: "src/features/authentication",
        title: "Politica de confidențialitate",
        description:
          "Cum colectează, utilizează și protejează Novavex datele tale în spațiul de lucru ERP.",
        back: "Înapoi",
        sections: {
          dataCollection: {
            title: "Datele pe care le colectăm",
            body: "Colectăm doar informațiile despre cont și spațiul de lucru necesare pentru a opera modulele ERP, precum numele, e-mailul de serviciu și rolurile atribuite.",
          },
          dataUsage: {
            title: "Cum utilizăm datele tale",
            body: "Datele tale sunt folosite pentru autentificarea accesului, aplicarea permisiunilor bazate pe roluri și atribute și furnizarea funcționalităților solicitate în spațiul de lucru.",
          },
          dataProtection: {
            title: "Cum protejăm datele tale",
            body: "Token-urile de acces sunt de scurtă durată, iar token-urile de reîmprospătare sunt stocate în cookie-uri httpOnly. Datele în tranzit sunt criptate, iar accesul este restricționat prin politici RBAC și ABAC.",
          },
          contact: {
            title: "Contactează-ne",
            body: "Dacă ai întrebări despre această politică, contactează-ne prin resursele de suport disponibile din pagina de autentificare.",
          },
        },
      },
      supportPage: {
        eyebrow: "src/features/authentication",
        title: "Asistență",
        description:
          "Găsește răspunsuri și primește ajutor pentru spațiul tău de lucru Novavex ERP.",
        back: "Înapoi",
        sections: {
          gettingStarted: {
            title: "Primii pași",
            body: "Autentifică-te cu e-mailul de serviciu și parola. Dacă nu ai încă un cont, folosește linkul „Creează cont” din pagina de autentificare pentru a solicita acces.",
          },
          accountAccess: {
            title: "Cont și acces",
            body: "Accesul la modulele ERP este controlat prin permisiuni bazate pe roluri și atribute. Dacă un modul pare indisponibil, contactează administratorul spațiului de lucru pentru a-ți verifica rolurile.",
          },
          troubleshooting: {
            title: "Depanare",
            body: "Dacă autentificarea eșuează, verifică e-mailul și parola și asigură-te că tasta Caps Lock este dezactivată. Sesiunile folosesc token-uri de acces de scurtă durată, așa că s-ar putea să fie nevoie să te autentifici din nou după o perioadă de inactivitate.",
          },
          contactSupport: {
            title: "Contactează asistența",
            body: "Mai ai nevoie de ajutor? Contactează administratorul spațiului de lucru sau echipa de asistență Novavex pentru sprijin suplimentar.",
          },
        },
      },
      directory: {
        assets: "Imagini statice globale, iconițe și alte fișiere partajate.",
        components: "Blocuri UI reutilizabile partajate între module.",
        config:
          "Configurație la nivel de aplicație și metadate de arhitectură.",
        context: "Contexte React globale precum autentificare sau temă.",
        features: "Domenii ERP autonome care funcționează ca mini aplicații.",
        hooks:
          "Hook-uri reutilizabile care păstrează componentele de afișare simple.",
        lib: "Puncte de integrare pentru librării, precum clienți API sau configurări de query.",
        providers:
          "Providere de nivel superior care compun starea globală a aplicației.",
        routes:
          "Puncte de intrare pentru rutare și compunerea rutelor aplicației.",
        services:
          "Funcții de servicii cross-feature atunci când un modul nu trebuie să le dețină.",
        types: "Contracte TypeScript globale partajate între funcționalități.",
        utils: "Funcții helper pure reutilizate în mai multe zone.",
      },
      modules: {
        dashboard: {
          name: "Tablou de bord",
          description:
            "Zonă de intrare care agregă KPI-uri, notificări și navigația globală ERP.",
        },
        financial: {
          name: "Contabilitate",
          description:
            "Fluxuri de contabilitate, facturi și registru izolate de celelalte domenii.",
        },
        inventory: {
          name: "Inventar",
          description:
            "Fluxuri autonome de stoc și depozit cu API-uri, hook-uri și tipuri proprii.",
        },
        crm: {
          name: "CRM",
          description:
            "Evidențe clienți, etape de pipeline și fluxuri comerciale de follow-up.",
        },
      },
      dashboard: {
        hero: {
          eyebrow: "Structură de bază",
          tags: [
            "Module orientate pe funcționalități",
            "Principii Bulletproof React",
            "TypeScript strict + aliasuri de căi",
          ],
        },
        sidenav: {
          ariaLabel: "Navigare tablou de bord",
          noRoles: "Niciun rol atribuit încă",
          nav: {
            dashboard: "Tablou de bord",
            inventory: "Inventar",
            accounting: "Contabilitate",
            users: "Utilizatori",
            organizations: "Organizații",
            crm: "CRM",
            support: "Suport",
            privacy: "Confidențialitate",
            signOut: "Deconectare",
          },
        },
        stats: {
          modules: {
            label: "Module",
            helper: "{{ready}} gata · {{planned}} planificate",
          },
          scopes: {
            label: "Permisiuni acordate",
            helper: "Permisiuni disponibile pentru această sesiune",
          },
          session: {
            label: "TTL sesiune",
          },
          roles: {
            label: "Roluri atribuite",
            helperEmpty: "Niciun rol atribuit încă",
          },
        },
        charts: {
          moduleStatus: {
            title: "Starea modulelor",
            description: "Module gata vs. planificate.",
          },
          activity: {
            title: "Activitate acces",
            description: "Tendință reprezentativă (exemplu, nu date live).",
          },
        },
        security: {
          title: "Bază de securitate enterprise",
          authProvider: "Provider de autentificare:",
          accessTokenTtl: "TTL token acces:",
          refreshToken: "Token de refresh:",
          signedInAs: "Autentificat ca",
          withRoles: "cu rol(uri)",
          authorizationModel: "Model de autorizare:",
          inventoryWritePermission: "Permisiune de scriere inventar:",
          rbacAbac: "(RBAC + ABAC)",
        },
        layout: {
          title: "Structură src recomandată",
          description:
            "Fiecare director are acum un loc dedicat în codul sursă.",
        },
        featureModules: {
          title: "Module ERP",
          description:
            "Fiecare domeniu este tratat ca o mini aplicație cu un contract public redus expus prin barrel export.",
        },
        grid: {
          title: "Module (componenta Grid)",
          description:
            "Aceleași date despre module afișate prin componenta reutilizabilă Grid, pe baza unui tablou de descriere a coloanelor.",
          columns: {
            module: "Modul",
            alias: "Alias",
            path: "Cale",
            status: "Stare",
            route: "Rută",
          },
          noRoute: "—",
          actions: {
            header: "Acțiuni",
            add: "Adaugă",
            edit: "Editează",
            delete: "Șterge",
            save: "Salvează",
            cancelForm: "Anulează",
            fieldName: "Nume modul",
            fieldDescription: "Descriere modul",
            newModuleName: "Modul nou",
            confirmDelete: 'Ștergi modulul "{{name}}"?',
          },
        },
        inventory: {
          title: "Anatomia funcționalității de inventar",
          description:
            "Modulul de inventar este implementarea de referință pentru o funcționalitate autonomă.",
          previewEyebrow: "api/ + hooks/ + utils/",
          previewTitle: "Previzualizare funcționalitate inventar",
          totalItems: "Articole totale",
          lowStock: "Stoc redus",
          warehouses: "Depozite",
          healthyStock: "Niveluri de stoc sănătoase",
          replenishStock_one: "{{count}} articol necesită reaprovizionare",
          replenishStock_few: "{{count}} articole necesită reaprovizionare",
          replenishStock_other:
            "{{count}} de articole necesită reaprovizionare",
        },
        rules: {
          title: "Reguli de bază",
          items: [
            "Folosește importuri @/ în locul căilor relative fragile.",
            "Păstrează logica de business în hook-uri, API-uri și utilitare, nu în JSX.",
            "Exportă doar API-ul public al fiecărei funcționalități prin barrel file.",
            "Rezervă starea partajată pentru providere și preocupări cross-feature.",
          ],
        },
        snapshot: {
          title: "Instantaneu module",
          description:
            "Domenii ERP reprezentative disponibile pentru extindere.",
        },
      },
    },
  },
} as const;

void i18n.use(initReactI18next).init({
  resources,
  lng: getInitialLanguage(),
  fallbackLng: "en",
  supportedLngs: supportedLanguages,
  compatibilityJSON: "v4",
  interpolation: {
    escapeValue: false,
  },
});

i18n.on("languageChanged", (language) => {
  if (typeof window !== "undefined") {
    window.localStorage.setItem(
      languageStorageKey,
      normalizeLanguage(language),
    );
  }
});

export default i18n;
