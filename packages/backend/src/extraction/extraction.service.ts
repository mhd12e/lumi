import { Injectable, BadRequestException, Logger } from '@nestjs/common';
// eslint-disable-next-line @typescript-eslint/no-var-requires
const mammoth = require('mammoth');

export interface LessonSection {
  heading: string;
  paragraphs: string[];
  images: string[];
  lists: string[][];
}

export interface CanonicalLesson {
  title: string;
  sections: LessonSection[];
}

@Injectable()
export class ExtractionService {
  private readonly logger = new Logger(ExtractionService.name);

  async extract(buffer: Buffer, mimeType: string, originalName: string): Promise<CanonicalLesson> {
    switch (mimeType) {
      case 'application/pdf':
        return this.extractPdf(buffer, originalName);
      case 'application/vnd.openxmlformats-officedocument.wordprocessingml.document':
        return this.extractDocx(buffer, originalName);
      case 'text/plain':
        return this.extractText(buffer, originalName);
      default:
        throw new BadRequestException(`Unsupported file type: ${mimeType}`);
    }
  }

  private async extractPdf(buffer: Buffer, name: string): Promise<CanonicalLesson> {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const { PDFParse } = require('pdf-parse');
    const parser = new PDFParse({ data: buffer });
    // Use internal API to extract text
    const info = await parser.getInfo();
    const textResult = await parser.getText();
    const text = typeof textResult === 'string' ? textResult : String(textResult);
    return this.textToCanonical(text, name);
  }

  private async extractDocx(buffer: Buffer, name: string): Promise<CanonicalLesson> {
    const result = await mammoth.extractRawText({ buffer });
    return this.textToCanonical(result.value, name);
  }

  private extractText(buffer: Buffer, name: string): CanonicalLesson {
    const text = buffer.toString('utf-8');
    return this.textToCanonical(text, name);
  }

  private textToCanonical(rawText: string, fileName: string): CanonicalLesson {
    // Derive title from filename (remove extension)
    const title = fileName.replace(/\.[^/.]+$/, '').replace(/[_-]/g, ' ');

    // Split into sections by double newlines or headings
    const lines = rawText.split('\n').map((l) => l.trimEnd());
    const sections: LessonSection[] = [];
    let currentSection: LessonSection = {
      heading: '',
      paragraphs: [],
      images: [],
      lists: [],
    };

    let currentParagraph = '';

    for (const line of lines) {
      const trimmed = line.trim();

      if (trimmed === '') {
        // End of paragraph
        if (currentParagraph.trim()) {
          currentSection.paragraphs.push(currentParagraph.trim());
          currentParagraph = '';
        }
        continue;
      }

      // Detect headings: all caps, short lines, or lines ending with ':'
      const isHeading =
        (trimmed.length < 80 && trimmed === trimmed.toUpperCase() && /[A-Z]/.test(trimmed)) ||
        (trimmed.length < 100 && trimmed.endsWith(':'));

      if (isHeading && (currentSection.paragraphs.length > 0 || currentSection.heading)) {
        // Save current paragraph first
        if (currentParagraph.trim()) {
          currentSection.paragraphs.push(currentParagraph.trim());
          currentParagraph = '';
        }
        // Push current section and start new one
        if (currentSection.heading || currentSection.paragraphs.length > 0) {
          sections.push(currentSection);
        }
        currentSection = {
          heading: trimmed.replace(/:$/, ''),
          paragraphs: [],
          images: [],
          lists: [],
        };
        continue;
      }

      // Detect list items
      if (/^[\-\*\u2022]\s/.test(trimmed) || /^\d+[\.\)]\s/.test(trimmed)) {
        if (currentParagraph.trim()) {
          currentSection.paragraphs.push(currentParagraph.trim());
          currentParagraph = '';
        }
        // Find or create current list
        const listItem = trimmed.replace(/^[\-\*\u2022\d\.)\s]+/, '').trim();
        if (
          currentSection.lists.length === 0 ||
          currentSection.paragraphs.length > 0
        ) {
          currentSection.lists.push([listItem]);
        } else {
          currentSection.lists[currentSection.lists.length - 1].push(listItem);
        }
        continue;
      }

      // Regular text — accumulate into paragraph
      currentParagraph += (currentParagraph ? ' ' : '') + trimmed;
    }

    // Flush remaining
    if (currentParagraph.trim()) {
      currentSection.paragraphs.push(currentParagraph.trim());
    }
    if (currentSection.heading || currentSection.paragraphs.length > 0 || currentSection.lists.length > 0) {
      sections.push(currentSection);
    }

    // If no sections were created, create one default section
    if (sections.length === 0) {
      sections.push({
        heading: '',
        paragraphs: [rawText.trim()],
        images: [],
        lists: [],
      });
    }

    return { title, sections };
  }
}
