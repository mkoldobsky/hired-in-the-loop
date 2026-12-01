// Pure helpers shared by fetch.mjs (and its tests): text cleanup, location filter, tracker dedupe.
export const norm = (s = "") => String(s).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/\(.*?\)/g, "").replace(/[^a-z0-9]/g, "");

const ENT = { amp: "&", lt: "<", gt: ">", quot: '"', nbsp: " ", "#x27": "'", "#39": "'", "#x2F": "/" };
export const decode = (s = "") => s.replace(/&(#?\w+);/g, (m, e) => ENT[e] ?? m);
export const strip = (s = "") => decode(decode(s).replace(/<(p|br|li|\/p|\/li|h\d)[^>]*>/gi, "\n").replace(/<[^>]+>/g, "")).replace(/\n{3,}/g, "\n\n").trim();

// Postings that are remote only for one country/region.
export const US_ONLY = /\bUS[- ]only|remote[^\n]{0,15}\((US|USA|U\.S\.|UK|EU|Canada|US\/Canada|US & Canada)[^)]{0,12}\)/i;

// "UK Only", "USA Only", "Europe Only" (RemoteOK, We Work Remotely), unless it also says anywhere/worldwide.
export const regionLocked = (loc = "") => (/\bonly\b/i.test(loc) || US_ONLY.test(loc)) && !/anywhere|worldwide/i.test(loc);

// A candidate is already tracked when the company matches (one name starts with the other) and one role contains the other.
export const isTracked = (c, tracked) => {
  const co = norm(c.company), ro = norm(c.role);
  return tracked.some((t) => {
    const tc = norm(t.company), tr = norm(t.role);
    return co && tc && (tc.startsWith(co) || co.startsWith(tc)) && (tr.includes(ro) || ro.includes(tr));
  });
};
