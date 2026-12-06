// Package-based access control. Applied INSIDE the vector query, so restricted
// text is never retrieved, never reaches the LLM and never appears in citations.

/** null = unrestricted (admin). Array = the only packages the user may read. */
export function allowedPackageIds(user) {
  if (!user) return [];
  if (user.role === 'admin') return null;
  return (user.packages || []).map(String);
}

/** Build a ChromaDB `where` filter. Returns null when the user can read nothing. */
export function buildChromaFilter(user, extra = []) {
  const pk = allowedPackageIds(user);
  const clauses = [{ isActive: true }, ...extra];
  if (pk !== null) {
    if (pk.length === 0) return null;
    clauses.push(pk.length === 1 ? { packageId: pk[0] } : { packageId: { $in: pk } });
  }
  return clauses.length === 1 ? clauses[0] : { $and: clauses };
}

export function canAccessDocument(user, doc) {
  const pk = allowedPackageIds(user);
  if (pk === null) return true;
  return pk.includes(String(doc.packageId));
}
