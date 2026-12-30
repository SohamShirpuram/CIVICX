import React, { useEffect, useState } from 'react';

const MESSAGES = {
  en: {
    offline: 'You are currently offline. Unsent changes stay in this open tab and are not officially registered until the server confirms.',
    reconnected: 'Connection restored. You may now retry any pending action.'
  },
  hi: {
    offline: 'आप अभी ऑफ़लाइन हैं। बिना भेजा गया विवरण इस खुले टैब में सुरक्षित है, लेकिन सर्वर पुष्टि तक आधिकारिक रूप से दर्ज नहीं है।',
    reconnected: 'कनेक्शन वापस आ गया है। अब आप लंबित कार्य पुनः कर सकते हैं।'
  },
  mr: {
    offline: 'तुम्ही सध्या ऑफलाइन आहात. न पाठवलेली माहिती या उघड्या टॅबमध्ये आहे, परंतु सर्व्हर पुष्टीशिवाय अधिकृत नोंद होत नाही.',
    reconnected: 'कनेक्शन पुन्हा सुरू झाले आहे. तुम्ही आता प्रलंबित कृती पुन्हा करू शकता.'
  }
};

export default function ConnectivityBanner({ language = 'English' }) {
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine !== false : true
  );
  const [showReconnected, setShowReconnected] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    let timer = null;
    const handleOffline = () => {
      if (timer) window.clearTimeout(timer);
      setShowReconnected(false);
      setIsOnline(false);
    };
    const handleOnline = () => {
      setIsOnline(true);
      setShowReconnected(true);
      timer = window.setTimeout(() => setShowReconnected(false), 4000);
    };
    window.addEventListener('offline', handleOffline);
    window.addEventListener('online', handleOnline);
    return () => {
      if (timer) window.clearTimeout(timer);
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('online', handleOnline);
    };
  }, []);

  if (isOnline && !showReconnected) return null;

  const langKey = language === 'Hindi' ? 'hi' : language === 'Marathi' ? 'mr' : 'en';
  const text = MESSAGES[langKey];

  return (
    <div
      className={`nwcmc-connectivity-banner${isOnline ? ' is-online' : ' is-offline'}`}
      role={isOnline ? 'status' : 'alert'}
      aria-live="polite"
    >
      {isOnline ? text.reconnected : text.offline}
    </div>
  );
}
