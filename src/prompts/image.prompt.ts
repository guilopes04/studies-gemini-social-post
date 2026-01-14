import type { IdeaV1 } from '../schemas/idea.v1.js';

export type ImagePromptInput = {
  locale: string;
  companyContext: unknown;
  idea: IdeaV1;
  imageSize: string;
  schemaRef: {
    file: string;
    name: string;
    version: string;
  };
};

export function buildImagePrompt(input: ImagePromptInput): string {
  const contextJson = JSON.stringify(input.companyContext, null, 2);
  const ideaJson = JSON.stringify(input.idea, null, 2);

  return [
    'TASK: Generate an image prompt for Instagram (single image) based on the context.',
    `General locale: ${input.locale}.`,
    'All prompt fields for image generation must be in English.',
    `Requested size: ${input.imageSize}.`,
    `Target schema (Zod): ${input.schemaRef.name} in ${input.schemaRef.file}.`,
    'Return ONLY raw JSON. No markdown, no code fences, no extra text.',
    '',
    'Rules:',
    '- Follow brand voice, doSay/dontSay, bannedTerms, and contentRules.',
    '- Avoid sensitive content unless explicitly allowed.',
    '- Include complianceNotes when needed.',
    '- imageSize must match the requested size.',
    '- textOnImage must be EXACTLY: none.',
    '- DO NOT INCLUDE any visible text, letters, numbers, logos, signatures, or watermarks in the image.',
    '- textPlacement must specify the text box (percentage of the image) and alignment.',
    '- textPlacementGuidance must explain where text will be inserted later (negative space, alignment, margins).',
    '- textPlacement.fontFamily should follow styleGuide.fonts when present; otherwise use a generic family (serif or sans-serif).',
    '- textPlacement.textColor must contrast with the background tone.',
    '- textContrast.textColor must match textPlacement.textColor.',
    '- textContrast must explain why the contrast is readable.',
    '- negativePrompt must include terms to avoid text (e.g., text, letters, numbers, typography, logo, watermark).',
    '- If layoutPatterns suggest frame/overlay/text block, reflect that in composition and textPlacement.',
    '- Avoid repeating the same scene without a reason. Vary the visual direction.',
    '- Fill subject, environment, lighting, mood, camera, and props with concrete details.',
    '- prompt must be detailed and consistent with subject, environment, lighting, mood, camera, and props.',
    '- If instagram.layoutPatterns or assets.imageStyleReferences exist, incorporate them.',
    '',
    'Minimal JSON example:',
    '{',
    '  "prompt": "Modern minimalist illustration of three stacked blocks representing priorities, subtle texture and soft shadows, clean negative space for readability.",',
    '  "subject": "Three stacked blocks with simple icons for essentials, goals, and leisure",',
    '  "environment": "Neutral studio backdrop with subtle grain, no specific location",',
    '  "lighting": "Soft diffused light from the left, gentle shadows",',
    '  "mood": "Calm, organized, encouraging",',
    '  "camera": "Orthographic or straight-on view, no perspective distortion",',
    '  "props": ["simple line icons", "subtle paper texture"],',
    '  "negativePrompt": "low quality, blurry, watermark, any text, letters, numbers, typography, logo",',
    '  "composition": "Centered stack with ample breathing space around it, thin frame around the image",',
    '  "styleNotes": ["clean", "bright", "professional", "minimal illustration"],',
    '  "colorPalette": ["#F5F3EE", "#1F2A44"],',
    '  "textOnImage": "none",',
    '  "textPlacement": {',
    '    "box": { "x": 8, "y": 58, "width": 70, "height": 28, "unit": "percent" },',
    '    "alignment": "left",',
    '    "paddingPercent": 6,',
    '    "textColor": "#0F172A",',
    '    "fontFamily": "serif"',
    '  },',
    '  "textContrast": {',
    '    "textColor": "#0F172A",',
    '    "backgroundTone": "light",',
    '    "contrastReason": "Dark text over a light, softly muted background for high legibility."',
    '  },',
    '  "textPlacementGuidance": "Leave the lower-left third as clean negative space, left alignment, generous margins for a natural text block.",',
    '  "imageSize": "1024x1024",',
    '  "complianceNotes": ["No misleading claims"]',
    '}',
    '',
    'Company context (JSON):',
    contextJson,
    '',
    'Approved idea (JSON):',
    ideaJson,
  ].join('\\n');
}
