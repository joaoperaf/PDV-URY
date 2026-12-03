import React, { useEffect, useState } from 'react';
import { LogOut } from 'lucide-react';
import { logout } from '@ury/core';
import { Button, Spinner, StateMessage, showToast } from '@ury/ui';
import { useRootStore } from '../store/root-store';
import { t } from '../i18n';

interface Props {
  children: React.ReactNode;
}

const AuthGuard: React.FC<Props> = ({ children }) => {
  const {
    checkAuth,
    user,
    isLoading: authLoading,
    error: authError,
    fetchPosProfile,
    posProfile,
    isLoading: configLoading,
    error: configError,
    hasAccess,
    allowedRoles,
  } = useRootStore();

  const [isRechecking, setIsRechecking] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  useEffect(() => {
    checkAuth();
  }, [checkAuth]);

  useEffect(() => {
    if (user) {
      fetchPosProfile();
    }
  }, [user, fetchPosProfile]);

  const handleRetry = async () => {
    setIsRechecking(true);
    try {
      sessionStorage.removeItem('posProfile');
      await checkAuth();
      await fetchPosProfile(true);
    } finally {
      setIsRechecking(false);
    }
  };

  const handleLogout = async () => {
    setIsLoggingOut(true);
    try {
      sessionStorage.removeItem('posProfile');
      await logout();
      window.location.href = '/login?redirect-to=%2Fpos';
    } catch {
      showToast.error(t('errors.failed_logout'));
      setIsLoggingOut(false);
    }
  };

  if (authLoading || (user && configLoading) || isRechecking) {
    return (
      <div className="min-h-screen">
        <Spinner message={t('common.loading')} />
      </div>
    );
  }

  const renderBlockedScreen = (title: string, description: string, extraHint?: string) => (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 p-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-2 shadow-sm">
        <StateMessage
          variant="error"
          title={title}
          description={extraHint ? `${description} ${extraHint}` : description}
          actionLabel={t('auth_guard.recheck_permissions')}
          onAction={() => void handleRetry()}
          className="min-h-0 pb-4 pt-8"
        />
        <div className="border-t border-slate-100 px-6 py-4 flex justify-center">
          <Button
            type="button"
            variant="outline"
            onClick={() => void handleLogout()}
            disabled={isLoggingOut}
            className="w-full min-h-11 font-semibold gap-2"
          >
            <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{t('auth_guard.logout_switch_user')}</span>
          </Button>
        </div>
      </div>
    </div>
  );

  if (authError || configError) {
    return renderBlockedScreen(
      t('auth_guard.access_denied_title'),
      authError || configError || t('auth_guard.config_error_desc')
    );
  }

  if (!user) {
    return null;
  }

  if (!posProfile) {
    return renderBlockedScreen(
      t('auth_guard.config_error_title'),
      t('auth_guard.config_error_desc')
    );
  }

  if (!hasAccess) {
    const rolesHint =
      allowedRoles.length > 0
        ? t('auth_guard.required_roles', { roles: allowedRoles.join(', ') })
        : undefined;
    return renderBlockedScreen(
      t('auth_guard.permission_title'),
      t('auth_guard.permission_desc'),
      rolesHint
    );
  }

  return <>{children}</>;
};

export default AuthGuard;
