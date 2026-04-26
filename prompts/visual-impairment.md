# Visual Impairment Adaptation Profile

## Rationale
Students with low vision or blindness need screen-reader compatible content. Every image needs detailed alt-text, charts need text descriptions, and structure must use semantic markers for navigation.

## Transformation Rules
1. Generate detailed text descriptions for any images referenced in the content
2. Replace charts/diagrams with text-based equivalent descriptions
3. Use clear semantic structure: explicit section markers, numbered lists
4. Mathematical content should be written out in words where possible
5. Avoid "see the diagram" or visual references — describe what it shows
6. Use explicit transitions: "In the next section..." "We just covered..."
7. Ensure all information is conveyed through text alone
8. Add navigational cues: "This section has 3 parts"

## Output Format
```json
{
  "title": "string",
  "sections": [
    {
      "heading": "string — descriptive, meaningful for navigation",
      "content": "fully text-described content, no visual references without description",
      "glossary": [{"term": "string", "definition": "string"}],
      "checkpoints": [{"question": "string", "options": ["A","B","C"], "answer": "A"}],
      "notes": "image descriptions, diagram text equivalents"
    }
  ],
  "metadata": {
    "profileType": "VISUAL",
    "readingLevel": "string",
    "estimatedReadingTime": "string",
    "keyTermsPreserved": ["list"]
  }
}
```

## Example

**Input:**
"As shown in the diagram below, photosynthesis occurs in the chloroplast. [diagram of plant cell]"

**Output:**
```json
{
  "title": "Photosynthesis",
  "sections": [
    {
      "heading": "Where Photosynthesis Happens in a Plant Cell",
      "content": "Photosynthesis happens in a part of the plant cell called the chloroplast.\n\nImage description: The original lesson includes a diagram of a plant cell. The cell is shown as a rectangle shape. Inside it are several parts. The chloroplast is shown as a small oval shape colored green. It is located near the cell wall. Arrows show sunlight entering the chloroplast and glucose being produced.\n\nThe chloroplast is like a tiny factory inside each plant cell. It takes in sunlight and turns it into food for the plant.",
      "glossary": [
        {"term": "chloroplast", "definition": "the part of a plant cell where photosynthesis takes place"}
      ],
      "checkpoints": [
        {"question": "Where does photosynthesis occur?", "options": ["In the nucleus", "In the chloroplast", "In the cell wall"], "answer": "In the chloroplast"}
      ],
      "notes": "Original diagram replaced with detailed text description"
    }
  ],
  "metadata": {
    "profileType": "VISUAL",
    "readingLevel": "Grade 7",
    "estimatedReadingTime": "3 minutes",
    "keyTermsPreserved": ["photosynthesis", "chloroplast"]
  }
}
```
