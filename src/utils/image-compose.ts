import sharp from 'sharp';

export type TextOverlayContent = {
  headline: string;
  body?: string | null;
  footer?: string | null;
};

export type TextPlacement = {
  box: { x: number; y: number; width: number; height: number; unit: 'percent' };
  alignment: 'left' | 'center' | 'right';
  paddingPercent: number;
  textColor: string;
  fontFamily: string;
};

export async function composeImageWithText(params: {
  inputPath: string;
  outputPath: string;
  overlay: TextOverlayContent;
  placement: TextPlacement;
}): Promise<{
  requestedTextColor: string;
  resolvedTextColor: string;
  strokeColor: string | null;
  strokeWidth: number;
  contrastRatio: number;
  backgroundSample: { r: number; g: number; b: number; hex: string; luminance: number };
}> {
  const image = sharp(params.inputPath);
  const metadata = await image.metadata();
  const width = metadata.width ?? 0;
  const height = metadata.height ?? 0;

  if (!width || !height) {
    throw new Error('Unable to read image dimensions for text composition.');
  }

  const layout = buildLayout({
    width,
    height,
    overlay: params.overlay,
    placement: params.placement,
  });

  const backgroundSample = await sampleAverageColor(image.clone(), width, height, params.placement.box);
  const resolvedStyle = resolveTextStyle({
    requested: params.placement.textColor,
    background: backgroundSample,
  });

  const svg = buildSvg({
    width,
    height,
    layout,
    placement: params.placement,
    style: resolvedStyle,
  });

  await image
    .composite([{ input: Buffer.from(svg), top: 0, left: 0 }])
    .png()
    .toFile(params.outputPath);

  return {
    requestedTextColor: params.placement.textColor,
    resolvedTextColor: resolvedStyle.fill,
    strokeColor: resolvedStyle.stroke,
    strokeWidth: resolvedStyle.strokeWidth,
    contrastRatio: resolvedStyle.contrastRatio,
    backgroundSample: {
      ...backgroundSample,
      hex: rgbToHex(backgroundSample),
      luminance: relativeLuminance(backgroundSample),
    },
  };
}

type LayoutLine = {
  text: string;
  fontSize: number;
  fontWeight: number;
};

type TextLayout = {
  x: number;
  y: number;
  width: number;
  height: number;
  lineHeight: number;
  lines: LayoutLine[];
};

function buildLayout(params: {
  width: number;
  height: number;
  overlay: TextOverlayContent;
  placement: TextPlacement;
}): TextLayout {
  const box = params.placement.box;
  const boxX = (params.width * box.x) / 100;
  const boxY = (params.height * box.y) / 100;
  const boxWidth = (params.width * box.width) / 100;
  const boxHeight = (params.height * box.height) / 100;

  const padding = Math.min(boxWidth, boxHeight) * (params.placement.paddingPercent / 100);
  const innerX = boxX + padding;
  const innerY = boxY + padding;
  const innerWidth = Math.max(1, boxWidth - padding * 2);
  const innerHeight = Math.max(1, boxHeight - padding * 2);

  const baseHeadline = params.width * 0.06;
  const baseBody = params.width * 0.038;
  const baseFooter = params.width * 0.03;

  let scale = 1;
  let lines: LayoutLine[] = [];
  let lineHeight = baseBody * 1.2;

  for (let i = 0; i < 2; i += 1) {
    const headlineSize = baseHeadline * scale;
    const bodySize = baseBody * scale;
    const footerSize = baseFooter * scale;
    const sectionGap = bodySize * 0.6;

    lines = [];

    lines.push(
      ...wrapTextBlock(params.overlay.headline, innerWidth, headlineSize).map((text) => ({
        text,
        fontSize: headlineSize,
        fontWeight: 700,
      })),
    );

    if (params.overlay.body) {
      lines.push({ text: '', fontSize: bodySize, fontWeight: 400 });
      lines.push(
        ...wrapTextBlock(params.overlay.body, innerWidth, bodySize).map((text) => ({
          text,
          fontSize: bodySize,
          fontWeight: 400,
        })),
      );
    }

    if (params.overlay.footer) {
      lines.push({ text: '', fontSize: footerSize, fontWeight: 400 });
      lines.push(
        ...wrapTextBlock(params.overlay.footer, innerWidth, footerSize).map((text) => ({
          text,
          fontSize: footerSize,
          fontWeight: 500,
        })),
      );
    }

    const totalHeight = estimateTotalHeight(lines, sectionGap, lineHeight);
    if (totalHeight <= innerHeight) {
      break;
    }
    scale = innerHeight / totalHeight;
  }

  lineHeight = baseBody * scale * 1.2;

  return {
    x: innerX,
    y: innerY,
    width: innerWidth,
    height: innerHeight,
    lineHeight,
    lines,
  };
}

function estimateTotalHeight(lines: LayoutLine[], sectionGap: number, lineHeight: number): number {
  let total = 0;
  for (const line of lines) {
    if (line.text === '') {
      total += sectionGap;
      continue;
    }
    total += Math.max(lineHeight, line.fontSize * 1.2);
  }
  return total;
}

function wrapTextBlock(text: string, maxWidth: number, fontSize: number): string[] {
  const paragraphs = text.split(/\n+/).map((line) => line.trim()).filter(Boolean);
  const maxChars = Math.max(1, Math.floor(maxWidth / (fontSize * 0.55)));
  const lines: string[] = [];

  for (const paragraph of paragraphs) {
    const words = paragraph.split(/\s+/).filter(Boolean);
    let current: string[] = [];

    for (const word of words) {
      const next = current.length === 0 ? word : `${current.join(' ')} ${word}`;
      if (next.length <= maxChars) {
        current.push(word);
      } else {
        lines.push(current.join(' '));
        current = [word];
      }
    }

    if (current.length > 0) {
      lines.push(current.join(' '));
    }

    lines.push('');
  }

  if (lines.length > 0) {
    lines.pop();
  }

  return lines.length === 0 ? [''] : lines;
}

function buildSvg(params: {
  width: number;
  height: number;
  layout: TextLayout;
  placement: TextPlacement;
  style: ResolvedTextStyle;
}): string {
  const alignment = params.placement.alignment;
  const anchor = alignment === 'center' ? 'middle' : alignment === 'right' ? 'end' : 'start';
  const x =
    alignment === 'center'
      ? params.layout.x + params.layout.width / 2
      : alignment === 'right'
        ? params.layout.x + params.layout.width
        : params.layout.x;

  let y = params.layout.y;
  const linesSvg = params.layout.lines
    .map((line) => {
      if (line.text === '') {
        y += params.layout.lineHeight * 0.6;
        return '';
      }
      const text = escapeXml(line.text);
      const lineHeight = Math.max(params.layout.lineHeight, line.fontSize * 1.2);
      const strokeWidth = Math.max(1, line.fontSize * 0.06);
      const strokeAttrs = params.style.stroke
        ? ` stroke="${params.style.stroke}" stroke-width="${strokeWidth.toFixed(
            2,
          )}" paint-order="stroke" stroke-linejoin="round"`
        : '';
      const element = `<text x="${x}" y="${y}" font-family="${params.placement.fontFamily}" font-size="${line.fontSize.toFixed(
        2,
      )}" font-weight="${line.fontWeight}" fill="${params.style.fill}" text-anchor="${anchor}" dominant-baseline="hanging"${strokeAttrs}>${text}</text>`;
      y += lineHeight;
      return element;
    })
    .filter(Boolean)
    .join('');

  return `<svg width="${params.width}" height="${params.height}" viewBox="0 0 ${params.width} ${params.height}" xmlns="http://www.w3.org/2000/svg">${linesSvg}</svg>`;
}

type RgbColor = { r: number; g: number; b: number };

type ResolvedTextStyle = {
  fill: string;
  stroke: string | null;
  strokeWidth: number;
  contrastRatio: number;
};

function resolveTextStyle(params: { requested: string; background: RgbColor }): ResolvedTextStyle {
  const preferred = parseColor(params.requested);
  const background = params.background;
  const candidates: RgbColor[] = [];

  if (preferred) {
    candidates.push(preferred);
  }
  candidates.push({ r: 255, g: 255, b: 255 }, { r: 0, g: 0, b: 0 });

  let best = candidates[0];
  let bestRatio = contrastRatio(best, background);

  for (const candidate of candidates.slice(1)) {
    const ratio = contrastRatio(candidate, background);
    if (ratio > bestRatio) {
      best = candidate;
      bestRatio = ratio;
    }
  }

  const minContrast = 4.5;
  const preferredRatio = preferred ? contrastRatio(preferred, background) : 0;
  const chosen = preferred && preferredRatio >= minContrast ? preferred : best;
  const chosenRatio = contrastRatio(chosen, background);
  const luminance = relativeLuminance(chosen);
  const strokeColor = luminance > 0.5 ? 'rgba(0, 0, 0, 0.55)' : 'rgba(255, 255, 255, 0.6)';

  return {
    fill: rgbToHex(chosen),
    stroke: strokeColor,
    strokeWidth: 2,
    contrastRatio: chosenRatio,
  };
}

function parseColor(input: string): RgbColor | null {
  const normalized = input.trim().toLowerCase();
  if (normalized.startsWith('#')) {
    const hex = normalized.slice(1);
    if (hex.length === 3) {
      const r = parseInt(hex[0] + hex[0], 16);
      const g = parseInt(hex[1] + hex[1], 16);
      const b = parseInt(hex[2] + hex[2], 16);
      return { r, g, b };
    }
    if (hex.length === 6) {
      const r = parseInt(hex.slice(0, 2), 16);
      const g = parseInt(hex.slice(2, 4), 16);
      const b = parseInt(hex.slice(4, 6), 16);
      return { r, g, b };
    }
    return null;
  }

  const rgbMatch = normalized.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
  if (rgbMatch) {
    return {
      r: Number(rgbMatch[1]),
      g: Number(rgbMatch[2]),
      b: Number(rgbMatch[3]),
    };
  }

  return null;
}

function rgbToHex(color: RgbColor): string {
  const toHex = (value: number) => Math.max(0, Math.min(255, Math.round(value))).toString(16).padStart(2, '0');
  return `#${toHex(color.r)}${toHex(color.g)}${toHex(color.b)}`.toUpperCase();
}

function relativeLuminance(color: RgbColor): number {
  const toLinear = (value: number) => {
    const channel = value / 255;
    return channel <= 0.03928 ? channel / 12.92 : Math.pow((channel + 0.055) / 1.055, 2.4);
  };
  const r = toLinear(color.r);
  const g = toLinear(color.g);
  const b = toLinear(color.b);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrastRatio(foreground: RgbColor, background: RgbColor): number {
  const foregroundLum = relativeLuminance(foreground);
  const backgroundLum = relativeLuminance(background);
  const lighter = Math.max(foregroundLum, backgroundLum);
  const darker = Math.min(foregroundLum, backgroundLum);
  return (lighter + 0.05) / (darker + 0.05);
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function getBoxRect(
  width: number,
  height: number,
  box: { x: number; y: number; width: number; height: number; unit: 'percent' },
): { left: number; top: number; width: number; height: number } {
  const left = Math.round((width * box.x) / 100);
  const top = Math.round((height * box.y) / 100);
  const boxWidth = Math.round((width * box.width) / 100);
  const boxHeight = Math.round((height * box.height) / 100);

  const safeLeft = clamp(left, 0, Math.max(0, width - 1));
  const safeTop = clamp(top, 0, Math.max(0, height - 1));
  const safeWidth = clamp(boxWidth, 1, width - safeLeft);
  const safeHeight = clamp(boxHeight, 1, height - safeTop);

  return { left: safeLeft, top: safeTop, width: safeWidth, height: safeHeight };
}

async function sampleAverageColor(
  image: sharp.Sharp,
  width: number,
  height: number,
  box: { x: number; y: number; width: number; height: number; unit: 'percent' },
): Promise<RgbColor> {
  const region = getBoxRect(width, height, box);
  const { data } = await image
    .extract(region)
    .resize(1, 1, { fit: 'fill' })
    .raw()
    .toBuffer({ resolveWithObject: true });

  return {
    r: data[0] ?? 0,
    g: data[1] ?? 0,
    b: data[2] ?? 0,
  };
}

function escapeXml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/\"/g, '&quot;')
    .replace(/'/g, '&apos;');
}
