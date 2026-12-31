import React from 'react';
import '../styles/municipal-auth.css';

export const OFFICIAL_MUNICIPAL_LOGO = '/images/nanded-municipal-logo.png.jpeg';
export const OFFICIAL_MUNICIPAL_NAME = 'नांदेड वाघाळा शहर महानगरपालिका, नांदेड';

export default function MunicipalBrand({
  title = OFFICIAL_MUNICIPAL_NAME,
  subtitle = 'नागरिक सेवा पोर्टल',
  logoAlt = 'Nanded-Waghala City Municipal Corporation emblem',
  headingTag = 'h1',
}) {
  const Heading = headingTag === 'span' ? 'span' : 'h1';

  return (
    <>
      <div className="nwcmc-brand-logo">
        <img src={OFFICIAL_MUNICIPAL_LOGO} alt={logoAlt} />
      </div>
      <div className="nwcmc-brand-text">
        <Heading className="nwcmc-brand-title">{title}</Heading>
        {subtitle && <p className="nwcmc-brand-subtitle">{subtitle}</p>}
      </div>
    </>
  );
}
