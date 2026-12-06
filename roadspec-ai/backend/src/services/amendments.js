// "Latest amendment wins". Given retrieved chunks and a map of
// docId -> documents that amend it, flag every chunk whose source document has been
// amended by a LATER document that was also retrieved for this question.
// Flagged chunks stay visible (so the answer can explain the change) but are ranked
// after their amendments and labelled SUPERSEDED in the prompt.

export function resolveAmendments(chunks, amendedBy) {
  const present = new Set(chunks.map((c) => c.meta.docId));
  const annotated = chunks.map((c) => {
    const amenders = (amendedBy.get(c.meta.docId) || []).filter(
      (a) => present.has(a.id) && a.effectiveTs > c.meta.effectiveTs
    );
    return {
      ...c,
      superseded: amenders.length > 0,
      supersededBy: amenders.map((a) => a.name),
    };
  });
  return annotated.sort(
    (a, b) => Number(a.superseded) - Number(b.superseded) || a.distance - b.distance
  );
}
