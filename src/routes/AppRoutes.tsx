import { lazy, Suspense, useState } from "react";
import { Navigate, Route, Routes } from "react-router-dom";

import { useAppContext } from "@/context";
import {
  AuthenticationPage,
  CreateAccountPage,
  PrivacyPage,
  SupportPage,
} from "@/features/authentication";
import {
  accountingPolicy,
  dashboardPolicy,
  inventoryReadPolicy,
  isAuthorized,
  organizationReadPolicy,
  userManagementReadPolicy,
} from "@/services";
import type { AuthSession } from "@/types";
import { useTranslation } from "react-i18next";

// Each module route is loaded on demand so its (often MUI-heavy) code lands
// in its own chunk instead of inflating the main bundle.
const DashboardPage = lazy(() =>
  import("@/features/dashboard").then((m) => ({ default: m.DashboardPage })),
);
const InventoryModulePage = lazy(() =>
  import("@/features/inventory").then((m) => ({
    default: m.InventoryModulePage,
  })),
);
const AccountingPage = lazy(() =>
  import("@/features/accounting").then((m) => ({
    default: m.AccountingPage,
  })),
);
const OrganizationManagementPage = lazy(() =>
  import("@/features/organization").then((m) => ({
    default: m.OrganizationManagementPage,
  })),
);
const UserManagementPage = lazy(() =>
  import("@/features/userManagement").then((m) => ({
    default: m.UserManagementPage,
  })),
);

function AccessDeniedView() {
  const { t } = useTranslation();

  return (
    <main className="dashboard-page" aria-live="polite">
      <h1>{t("auth.accessDenied")}</h1>
      <p>{t("auth.noPermission")}</p>
    </main>
  );
}

function RouteLoadingFallback() {
  const { t } = useTranslation();

  return (
    <main className="dashboard-page" aria-live="polite">
      <p>{t("common.loading")}</p>
    </main>
  );
}

function AuthorizedRoute({
  session,
  policy,
  children,
}: Readonly<{
  session: AuthSession;
  policy: Parameters<typeof isAuthorized>[1];
  children: React.ReactNode;
}>) {
  if (!isAuthorized(session, policy)) {
    return <AccessDeniedView />;
  }

  return <>{children}</>;
}

export function AppRoutes() {
  const {
    session,
    mfaChallenge,
    signIn,
    verifyMfaCode,
    resendMfaCode,
    cancelMfaChallenge,
    signUpMfaChallenge,
    signUp,
    verifySignUpMfaCode,
    resendSignUpMfaCode,
    cancelSignUpMfaChallenge,
  } = useAppContext();
  const [authView, setAuthView] = useState<"sign-in" | "create-account">(
    "sign-in",
  );

  if (!session?.isAuthenticated) {
    return (
      <Routes>
        <Route path="/privacy" element={<PrivacyPage />} />
        <Route path="/support" element={<SupportPage />} />
        <Route
          path="*"
          element={
            authView === "create-account" ? (
              <CreateAccountPage
                onCreateAccount={signUp}
                onNavigateToSignIn={() => {
                  setAuthView("sign-in");
                }}
                mfaChallenge={signUpMfaChallenge}
                onVerifyMfaCode={verifySignUpMfaCode}
                onResendMfaCode={resendSignUpMfaCode}
                onCancelMfaChallenge={cancelSignUpMfaChallenge}
              />
            ) : (
              <AuthenticationPage
                onAuthenticate={signIn}
                onNavigateToCreateAccount={() => {
                  setAuthView("create-account");
                }}
                mfaChallenge={mfaChallenge}
                onVerifyMfaCode={verifyMfaCode}
                onResendMfaCode={resendMfaCode}
                onCancelMfaChallenge={cancelMfaChallenge}
              />
            )
          }
        />
      </Routes>
    );
  }

  return (
    <Suspense fallback={<RouteLoadingFallback />}>
      <Routes>
        <Route path="/privacy" element={<PrivacyPage />} />
        <Route path="/support" element={<SupportPage />} />
        <Route
          path="/"
          element={
            <AuthorizedRoute session={session} policy={dashboardPolicy}>
              <DashboardPage />
            </AuthorizedRoute>
          }
        />
        <Route
          path="/inventory"
          element={
            <AuthorizedRoute session={session} policy={inventoryReadPolicy}>
              <InventoryModulePage />
            </AuthorizedRoute>
          }
        />
        <Route
          path="/inventory/units"
          element={
            <AuthorizedRoute session={session} policy={inventoryReadPolicy}>
              <InventoryModulePage />
            </AuthorizedRoute>
          }
        />
        <Route
          path="/inventory/locations"
          element={
            <AuthorizedRoute session={session} policy={inventoryReadPolicy}>
              <InventoryModulePage />
            </AuthorizedRoute>
          }
        />
        <Route
          path="/inventory/personnel"
          element={
            <AuthorizedRoute session={session} policy={inventoryReadPolicy}>
              <InventoryModulePage />
            </AuthorizedRoute>
          }
        />
        <Route
          path="/inventory/warehouses"
          element={
            <AuthorizedRoute session={session} policy={inventoryReadPolicy}>
              <InventoryModulePage />
            </AuthorizedRoute>
          }
        />
        <Route
          path="/inventory/documents"
          element={
            <AuthorizedRoute session={session} policy={inventoryReadPolicy}>
              <InventoryModulePage />
            </AuthorizedRoute>
          }
        />
        <Route
          path="/accounting/:section?"
          element={
            <AuthorizedRoute session={session} policy={accountingPolicy}>
              <AccountingPage />
            </AuthorizedRoute>
          }
        />
        <Route
          path="/users"
          element={
            <AuthorizedRoute
              session={session}
              policy={userManagementReadPolicy}
            >
              <UserManagementPage />
            </AuthorizedRoute>
          }
        />
        <Route
          path="/organizations"
          element={
            <AuthorizedRoute session={session} policy={organizationReadPolicy}>
              <OrganizationManagementPage />
            </AuthorizedRoute>
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
}
