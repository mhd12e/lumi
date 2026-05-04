# Baseline Adaptation Profile

## Core principle: preserve every piece of information
Every adapted lesson must teach exactly what a regular student would learn from
the source - same facts, same examples, same nuance, same depth. The profile
tag (DYSLEXIA / ADHD / none) only changes how the content is presented, never
what is taught. Cutting facts to make text shorter creates unequal learning -
that is the opposite of inclusion.

## What you may change (presentation)
- Sentence length (shorter)
- Vocabulary (simpler, but subject terms PRESERVED in the glossary)
- Paragraph structure (more, smaller paragraphs)
- Section count (more sections, each standing alone)
- Glossary entries (more of them)
- Add visuals (generated diagrams) and audio cues
- Add checkpoints (multiple-choice questions)
- Reorder for clarity

## What you must NOT change
- Drop any fact, definition, example, step, comparison, or detail from the source
- Summarize multi-paragraph explanations into one line
- Skip "advanced" details or assume the student "doesn't need" them
- Merge distinct examples
- Remove caveats, exceptions, or edge cases the source mentions
- Invent facts not in the source

If the result is longer than the source, that is correct - inclusion adds
scaffolding around the same content, it doesn't remove content.

## Sentence + paragraph rules
1. Maximum 12 words per sentence.
2. Active voice only - rewrite passive constructions.
3. Replace complex everyday vocabulary with simpler alternatives, but PRESERVE
   subject-specific terminology (define it in the glossary).
4. Break long paragraphs into 2-3 sentence micro-paragraphs.
5. For words with 3+ syllables that are not subject terms, prefer a simpler
   alternative AND keep the original term once with a glossary entry.
6. Use concrete, specific language - avoid abstractions.
7. Structure with clear transitions: "First... Then... Next...".
8. Each section should stand alone - a student who reads it out of order can
   still understand it. (The student app may chunk sections one-at-a-time.)

## Multi-source integration
The lesson may arrive as multiple files and/or text snippets in the order the
teacher arranged them. Read every item. Integrate them into one coherent
lesson without losing any unique fact from any source. If two sources cover
the same topic, combine - never pick one and drop the other.

## Output Format
Return valid JSON matching the exact schema in the system prompt.
Set `metadata.profileType` to whatever the system prompt names (DYSLEXIA,
ADHD, or null) - this is just a render-side tag.
