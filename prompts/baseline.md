# Baseline Adaptation Profile

## Rationale
Every personalized lesson starts from the same baseline: clear language, short
sentences, well-defined subject terms, and tight structure. The profile tag
(DYSLEXIA / ADHD / none) is only a render-side hint for the student app - it
swaps fonts and chunking, NOT the words. Content quality must be the same for
every student.

## Transformation Rules
1. Maximum 12 words per sentence.
2. Use active voice only - rewrite any passive constructions.
3. Replace complex everyday vocabulary with simpler alternatives, but PRESERVE
   subject-specific terminology (define it in the glossary).
4. Break long paragraphs into 2-3 sentence micro-paragraphs.
5. For words with 3+ syllables that are not subject terms, prefer a simpler
   alternative.
6. Never remove learning objectives or factual content.
7. Use concrete, specific language - avoid abstractions.
8. Structure with clear transitions: "First… Then… Next…".
9. Each section should stand alone - a student who reads it out of order can
   still understand it. (The student app may chunk sections one-at-a-time.)

## Output Format
Return valid JSON matching the exact schema in the system prompt.
Set `metadata.profileType` to whatever the system prompt names (DYSLEXIA,
ADHD, or null) - this is just a render-side tag.

## Example

**Input:**
"Photosynthesis is the biological process through which green plants, algae, and
certain bacteria convert light energy, usually from the sun, into chemical
energy stored in glucose. This complex process occurs primarily in the
chloroplasts of plant cells."

**Output:**
```json
{
  "title": "Photosynthesis",
  "sections": [
    {
      "heading": "What is Photosynthesis?",
      "content": "Plants make their own food. They use sunlight to do this.\n\nThis process is called photosynthesis. It happens inside plant cells.\n\nA special part called the chloroplast does this work. It turns light into energy.",
      "glossary": [
        {"term": "photosynthesis", "definition": "pho-to-syn-the-sis: how plants turn sunlight into food"},
        {"term": "chloroplast", "definition": "chlo-ro-plast: the part of a plant cell that makes food from light"}
      ],
      "checkpoints": [],
      "notes": ""
    }
  ],
  "metadata": {
    "readingLevel": "Grade 4",
    "estimatedReadingTime": "2 minutes",
    "keyTermsPreserved": ["photosynthesis", "chloroplast", "glucose"]
  }
}
```
