import { parse } from "@babel/parser";
import { parser } from "@lezer/python";

// Fingerprint whole assertion expressions including expected values. Counting
// calls alone misses replacements such as expect(true).toBe(true).
export function assertionSignatures(file, source) {
  const found = [];
  if (file.endsWith(".py")) {
    parser.parse(source).iterate({
      enter(node) {
        if (node.type.isError) throw new Error("Python syntax error");
        if (node.name === "AssertStatement" || node.name === "CallExpression") {
          const text = source.slice(node.from, node.to);
          if (node.name === "AssertStatement" || /^(?:self\.assert|pytest\.(?:raises|warns))/.test(text)) found.push(text);
        }
        if (node.name === "FunctionDefinition") {
          const match = /^def\s+(test\w*)\s*\(/.exec(source.slice(node.from, node.from + 200));
          if (match) found.push("test " + match[1]);
        }
      }
    });
  } else {
    const ast = parse(source, {
      sourceType: "unambiguous", plugins: [/\.[cm]?tsx?$/.test(file) && "typescript", /\.[jt]sx?$/.test(file) && "jsx"].filter(Boolean)
    });
    function visit(node) {
      if (!node || typeof node !== "object") return;
      if (node.type === "CallExpression" || node.type === "OptionalCallExpression") {
        const expression = source.slice(node.start, node.end);
        if (/^(?:assert|expect|strictEqual|deepStrictEqual|[a-z_$][\w$]*\.(?:assert|expect))\b/.test(expression)) {
          found.push(expression);
          return;
        }
        if (/^(?:test|it|describe)\s*[(.]/.test(expression) && node.arguments[0]?.type === "StringLiteral") {
          found.push("test " + node.arguments[0].value);
        }
      }
      for (const value of Object.values(node)) {
        if (Array.isArray(value)) value.forEach(visit);
        else if (value?.type) visit(value);
      }
    }
    visit(ast.program);
  }
  return found;
}

export function keepsAssertions(file, before, after) {
  const remaining = assertionSignatures(file, after);
  for (const signature of assertionSignatures(file, before)) {
    const index = remaining.indexOf(signature);
    if (index < 0) return false;
    remaining.splice(index, 1);
  }
  return true;
}
