type LexicalText = {
  type: string;
  text?: string;
  children?: LexicalText[];
};

export function lexicalFromPlain(text: string): Record<string, unknown> {
  return {
    root: {
      type: "root",
      children: [
        {
          type: "paragraph",
          children: [
            {
              type: "text",
              text: text ?? "",
              version: 1,
              detail: 0,
              format: 0,
              mode: "normal",
              style: "",
            },
          ],
          direction: "ltr",
          format: "",
          indent: 0,
          version: 1,
        },
      ],
      direction: "ltr",
      format: "",
      indent: 0,
      version: 1,
    },
  };
}

export function plainFromLexical(value: unknown): string {
  if (typeof value === "string") {
    return value;
  }
  if (!value || typeof value !== "object") {
    return "";
  }
  const parts: string[] = [];
  const walk = (node: LexicalText) => {
    if (typeof node.text === "string") {
      parts.push(node.text);
    }
    for (const child of node.children ?? []) {
      walk(child);
    }
  };
  walk(value as LexicalText);
  return parts.join(" ").replace(/\s+/g, " ").trim();
}
