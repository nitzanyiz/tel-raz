// schema.org LocalBusiness built from the editor's "פרטי האתר" settings.
// Empty or unfilled ([למילוי]) values are left out.
const filled = (v) => typeof v === "string" && v.trim() !== "" && !v.includes("[למילוי]");

// "street, city" -> PostalAddress. Without a comma the whole value is the street.
function postalAddress(address) {
  const i = address.lastIndexOf(",");
  const out = { "@type": "PostalAddress" };
  if (i === -1) {
    out.streetAddress = address.trim();
  } else {
    out.streetAddress = address.slice(0, i).trim();
    out.addressLocality = address.slice(i + 1).trim();
  }
  out.addressCountry = "IL";
  return out;
}

function localBusiness(site) {
  const data = {
    "@context": "https://schema.org",
    "@type": "LocalBusiness",
    name: site.name,
    url: site.url,
    telephone: site.phoneDial,
    image: `${site.url}/assets/img/og.png`,
    logo: `${site.url}/assets/img/logo.png`,
  };
  // Other spellings of the name (the logo's wording first), so searches for any of them find the business.
  const altNames = [...new Set([site.logoText, ...(site.alternateNames || [])].filter(filled))]
    .filter((n) => n !== site.name);
  if (altNames.length) data.alternateName = altNames;
  if (filled(site.email)) data.email = site.email;
  if (filled(site.address)) data.address = postalAddress(site.address);
  // Opening hours are left out on purpose: the site's hours are free Hebrew text that Google
  // can't read, and Google takes the hours from the Business Profile anyway.
  const sameAs = [site.googleProfile, ...Object.values(site.social || {})].filter(filled);
  if (sameAs.length) data.sameAs = sameAs;
  return JSON.stringify(data);
}

module.exports = { localBusiness, filled };
