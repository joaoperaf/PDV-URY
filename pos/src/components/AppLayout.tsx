import { useEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Header from './Header';
import Footer from './Footer';

export const KDS_FULLSCREEN_EVENT = 'ury:kds-fullscreen';

const AppLayout = () => {
  const location = useLocation();
  const [isKdsFullscreen, setIsKdsFullscreen] = useState<boolean>(() => Boolean(document.fullscreenElement));

  useEffect(() => {
    const onCustomFullscreen = (ev: Event) => {
      const detail = (ev as CustomEvent<{ active?: boolean }>).detail;
      if (typeof detail?.active === 'boolean') {
        setIsKdsFullscreen(detail.active);
      }
    };
    const onNativeFullscreen = () => {
      if (!document.fullscreenElement) {
        setIsKdsFullscreen(false);
      } else if (window.location.pathname.endsWith('/kitchen')) {
        setIsKdsFullscreen(true);
      }
    };

    window.addEventListener(KDS_FULLSCREEN_EVENT, onCustomFullscreen);
    document.addEventListener('fullscreenchange', onNativeFullscreen);
    return () => {
      window.removeEventListener(KDS_FULLSCREEN_EVENT, onCustomFullscreen);
      document.removeEventListener('fullscreenchange', onNativeFullscreen);
    };
  }, []);

  useEffect(() => {
    if (!location.pathname.startsWith('/kitchen') && isKdsFullscreen) {
      setIsKdsFullscreen(false);
      if (document.fullscreenElement) {
        document.exitFullscreen().catch(() => {});
      }
    }
  }, [location.pathname, isKdsFullscreen]);

  const hideChrome = isKdsFullscreen && location.pathname.startsWith('/kitchen');

  return (
    <div className="flex flex-col h-screen bg-gray-100 font-inter">
      {!hideChrome && <Header />}
      <div className="flex-1 overflow-hidden">
        <Outlet />
      </div>
      {!hideChrome && <Footer />}
    </div>
  );
};

export default AppLayout;
