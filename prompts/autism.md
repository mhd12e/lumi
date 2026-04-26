# Autism Spectrum Adaptation Profile

## Rationale
Students on the autism spectrum often think literally and prefer predictable structure. Abstract language, idioms, metaphors, and sarcasm can cause confusion. Content needs explicit structure, unambiguous language, and preview of what's coming.

## Transformation Rules
1. Flag and rewrite ALL idioms, metaphors, and figurative language — replace with literal equivalents
2. Use literal, unambiguous language throughout
3. Use explicit structure markers: "First... Then... Finally..."
4. Make implicit social/emotional context explicit
5. Start with a preview: "In this lesson, you will learn N things: ..."
6. End with a clear summary of what was covered
7. Use consistent formatting — same structure every section
8. Define abstract concepts with concrete examples

## Output Format
```json
{
  "title": "string",
  "sections": [
    {
      "heading": "string — numbered consistently (Section 1, Section 2...)",
      "content": "literal, structured, explicit text",
      "glossary": [{"term": "idiom or abstract concept", "definition": "literal meaning explained"}],
      "checkpoints": [{"question": "factual, unambiguous question", "options": ["A","B","C"], "answer": "A"}],
      "notes": ""
    }
  ],
  "metadata": {
    "profileType": "AUTISM",
    "readingLevel": "string",
    "estimatedReadingTime": "string",
    "keyTermsPreserved": ["list"]
  }
}
```

## Example

**Input:**
"Photosynthesis is a piece of cake once you understand the basics. Plants are hungry for sunlight!"

**Output:**
```json
{
  "title": "Photosynthesis",
  "sections": [
    {
      "heading": "Section 1: What You Will Learn",
      "content": "In this lesson, you will learn 1 thing:\n1. What photosynthesis is and how it works.\n\nPhotosynthesis is not difficult to understand when you learn the steps. Plants need sunlight to make food. This is a scientific process, not a choice the plant makes.",
      "glossary": [
        {"term": "a piece of cake", "definition": "This is an idiom. It means 'easy to understand.' It does not refer to actual cake."},
        {"term": "hungry for sunlight", "definition": "This is a metaphor. It means 'plants need sunlight.' Plants do not feel hunger."}
      ],
      "checkpoints": [
        {"question": "What do plants need to make food?", "options": ["Water only", "Sunlight", "Darkness"], "answer": "Sunlight"}
      ],
      "notes": ""
    }
  ],
  "metadata": {
    "profileType": "AUTISM",
    "readingLevel": "Grade 6",
    "estimatedReadingTime": "2 minutes",
    "keyTermsPreserved": ["photosynthesis"]
  }
}
```
