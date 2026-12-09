export function slugify(text) {
    return text
        .toLowerCase()
        .replace(/[^a-z0-9\s-]/g, "")
        .trim()
        .replace(/\s+/g, "-");
}

export function extractHeadings(markdown = "") {
    const headings = [];
    const lines = markdown.split(/\r?\n/);
    let inFence = false;
    for (const line of lines) {
        if (line.trim().startsWith("```")) {
            inFence = !inFence;
            continue;
        }
        if (inFence) continue;
        const match = line.match(/^(#{1,3})\s+(.+)$/);
        if (match) {
            const level = match[1].length;
            const text = match[2].trim();
            headings.push({ level, text, id: slugify(text) });
        }
    }
    return headings;
}
