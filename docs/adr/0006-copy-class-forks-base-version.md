# Copying a Class forks an independent Base Version

---
Status: accepted
---

A **Class** offers a single Learning Path to a cohort for one term ("Redes 2026/1"). Each term, the Educator may want to **preserve the Path but start fresh** — same material, new students, last term's data left untouched. This is done by **copying** the Class into a new term ("Redes 2026/2").

The question this ADR settles: does the copy **share** the Path's Base Version with the original, or **fork** its own?

**Decision: the copy forks a new, independent Base Version.** The original term's content freezes; the new term can evolve freely; edits in one lineage never reach the other. This **qualifies the Base Version's "single live source"** invariant: it is now single-live *per Class lineage*, not globally singular.

## Considered Options

- **Fork on copy (chosen).** Deep-copy the Path content into a new Base Version owned by the new Class lineage. Clean temporal isolation: archiving 2026/1 actually preserves what its Learners saw, and 2026/2 can be revised without rewriting history.
- **Shared reference.** The copy resets only Learner data and points at the *same* Base Version. Honors "content reused, not duplicated" literally, but any edit for the new term silently rewrites the archived term's content — defeating the point of archiving for preservation.

## Consequences

- **The Base Version is no longer globally singular** — it is singular *within a Class lineage*. The CONTEXT.md "single live source" wording is amended accordingly.
- **The reuse principle is scoped to *simultaneous* offerings, not successive terms.** Two Classes in the *same* term still reuse one Path by reference; a *copy across* terms forks. "Content reused, not duplicated" was always aimed at parallel cohorts, not semester rollover.
- **Storage cost:** each copied term carries its own Path content. Acceptable for the isolation it buys; the alternative's hidden cost (rewriting archived history) is worse.
- **Lifecycle ops (archive / unarchive / delete) act on the Class** and its lineage; deleting a copied Class removes its forked Base Version, not the original's.
- **Refined by ADR-0008/0010:** "no carried-over Learner data" means **run data** — per-(Learner, Block) **Profiles** and **Attempts** — which a copy/delete zeroes. A Learner's **Approach Affinity** is *not* run data: it is Learner-scoped and **durable across Classes**, so it is neither forked nor deleted with a Class. Copy/delete touches the run, not the Learner's cross-Class characteristics.
