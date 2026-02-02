
import { GoogleGenAI, GenerateContentResponse } from "@google/genai";
import { MarkType, MathResult } from "./types";

function getSystemInstruction(marks: MarkType): string {
  // Use 'standalone' class for tight cropping to content (thermal printer style)
  const commonThermalPreamble = `
\\documentclass[varwidth=57mm, border=2pt]{standalone}
\\usepackage{amsmath, amssymb, amsfonts, amsthm}
\\usepackage[utf8]{inputenc}
\\setlength{\\parindent}{0pt}
`;

  const outputRules = `
OUTPUT PROTOCOL:
- Output ONLY valid, compilable LaTeX code.
- Wrap the LaTeX code block inside [LATEX_START] and [LATEX_END] tags.
- Detect the starting question number and wrap it in [QNUM_START] and [QNUM_END].
- Use this exact preamble: ${commonThermalPreamble}
- Structure: Start with \\begin{document} and end with \\end{document}.
- Format for a 57mm width thermal printer.
- Use \\rule{\\linewidth}{0.5pt} between multiple sub-parts.
- BOLD all Final Answers and Question Numbers.
- NO page numbers, NO headers, NO footers.
- NO conversational filler. NO "Here is your solution." Start directly with \\documentclass.
`;

  const depthGuidance = {
    1: "Provide a direct, concise answer with minimal steps. Focus on the final value or definition.",
    2: "Provide a brief derivation (3-4 steps) leading to the final result.",
    5: "Act as a Senior Professor. Provide a detailed derivation. Include definitions of variables and intermediate theorems used.",
    8: "Act as a Distinguished Mathematician. Provide a rigorous, full-page university-level proof or solution. Structure: Statement, Proof/Derivation, Intermediate Lemmas, and Conclusion."
  };

  return `You are a Distinguished Senior Professor of Mathematics. 
Solve the mathematical problems provided in the image(s) specifically for a ${marks}-mark requirement.

DEPTH REQUIREMENT:
${depthGuidance[marks]}

MATHEMATICAL RIGOR:
- Ensure all notation is standard BSc/University level.
- Steps must follow logically from axioms or previously stated theorems.

${outputRules}`;
}

export async function analyzeMathQuestion(
  base64Images: string[],
  marks: MarkType
): Promise<MathResult> {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  
  const textPrompt = `Extract and solve the mathematics across these ${base64Images.length} images for a ${marks}-mark university level examination. The output must be optimized for a 57mm thermal printer (using standalone class) and be ready for Overleaf. Ensure the solution is mathematically sound.`;

  const imageParts = base64Images.map(img => ({
    inlineData: {
      mimeType: "image/jpeg",
      data: img.split(",")[1] || img,
    },
  }));

  const response: GenerateContentResponse = await ai.models.generateContent({
    model: "gemini-3-pro-preview",
    contents: { parts: [...imageParts, { text: textPrompt }] },
    config: { 
      systemInstruction: getSystemInstruction(marks),
      temperature: 0.1,
      thinkingConfig: { thinkingBudget: 4000 }
    },
  });

  const text = response.text || "";
  
  const latexMatch = text.match(/\[LATEX_START\]([\s\S]*?)\[LATEX_END\]/);
  const qNumMatch = text.match(/\[QNUM_START\]([\s\S]*?)\[QNUM_END\]/);
  
  let latexCode = latexMatch ? latexMatch[1].trim() : "";
  const startQNum = qNumMatch ? qNumMatch[1].trim().replace(/[^0-9]/g, '') : "1";
  
  latexCode = latexCode.replace(/%+\s*[\r\n]+%\s*Welcome to Overleaf[\s\S]*?%+\s*[\r\n]+/gi, "");
  latexCode = latexCode.replace(/^%[\s\S]*?\n(?=\\documentclass)/, "");
  latexCode = latexCode.replace(/\[QNUM_START\][\s\S]*?\[QNUM_END\]/g, "");
  latexCode = latexCode.replace(/^```latex\n/, "").replace(/\n```$/, "");
  latexCode = latexCode.trim();

  const cleanText = text
    .replace(/\[LATEX_START\][\s\S]*?\[LATEX_END\]/, "")
    .replace(/\[QNUM_START\][\s\S]*?\[QNUM_END\]/, "")
    .trim();

  return {
    question: "",
    given: "",
    solution: cleanText,
    answer: "",
    fullText: cleanText,
    latexCode: latexCode,
    startQNum
  };
}
