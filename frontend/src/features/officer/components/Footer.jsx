import React from 'react';

export default function Footer({ t }) {
  return (
    <footer className="officer-footer" role="contentinfo">
      {t?.footerText ||
        'Prototype • Not an official Government website | नांदेड वाघाळा शहर महानगरपालिका, नांदेड — आपली महानगरपालिका, आपल्या सेवेसाठी'}
    </footer>
  );
}
