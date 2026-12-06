import fs from "fs";
import path from "path";

export interface Post {
  slug: string;
  title: string;
  date: string;
  formattedDate: string;
  excerpt: string;
  content: string;
  readingTime: string;
  wordCount: number;
}

const POSTS_DIRECTORY = path.join(process.cwd(), "content/posts");

export function parseFrontmatter(fileContents: string): { metadata: Record<string, string>; content: string } {
  const match = fileContents.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/);
  const metadata: Record<string, string> = {};

  if (!match) {
    return { metadata, content: fileContents.trim() };
  }

  const yamlBlock = match[1];
  const content = match[2].trim();

  yamlBlock.split(/\r?\n/).forEach((line) => {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) return;
    const colonIndex = trimmed.indexOf(":");
    if (colonIndex !== -1) {
      const key = trimmed.slice(0, colonIndex).trim();
      let value = trimmed.slice(colonIndex + 1).trim();
      value = value.replace(/^["']|["']$/g, "").trim();
      metadata[key] = value;
    }
  });

  return { metadata, content };
}

function calculateReadingTime(text: string): { readingTime: string; wordCount: number } {
  // Strip code blocks and Markdown syntax for more accurate word count
  const cleanText = text
    .replace(/```[\s\S]*?```/g, "")
    .replace(/!\[.*?\]\(.*?\)/g, "")
    .replace(/\[.*?\]\(.*?\)/g, "")
    .replace(/#{1,6}\s+/g, "")
    .replace(/[*_~`>]/g, "");

  const words = cleanText.trim().split(/\s+/).filter(Boolean).length;
  const minutes = Math.max(1, Math.ceil(words / 220));
  return {
    readingTime: `${minutes} min read`,
    wordCount: words,
  };
}

function formatDate(dateStr: string): string {
  if (!dateStr) return "";
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    return d.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  } catch {
    return dateStr;
  }
}

export function getPostBySlug(slug: string): Post | null {
  try {
    const filePath = path.join(POSTS_DIRECTORY, `${slug}.md`);
    if (!fs.existsSync(filePath)) {
      return null;
    }

    const fileContents = fs.readFileSync(filePath, "utf8");
    const { metadata, content } = parseFrontmatter(fileContents);
    const { readingTime, wordCount } = calculateReadingTime(content);

    // Fallback title from first h1 if missing
    let title = metadata.title;
    if (!title) {
      const h1Match = content.match(/^#\s+(.+)$/m);
      title = h1Match ? h1Match[1].trim() : slug.replace(/-/g, " ");
    }

    // Fallback excerpt
    let excerpt = metadata.excerpt;
    if (!excerpt) {
      const firstPara = content
        .split(/\n\s*\n/)
        .find((p) => !p.startsWith("#") && !p.startsWith("---") && !p.startsWith("!"))
        ?.replace(/[*_`]/g, "")
        .trim();
      excerpt = firstPara ? firstPara.slice(0, 140) + "..." : "";
    }

    return {
      slug,
      title,
      date: metadata.date || "",
      formattedDate: formatDate(metadata.date || ""),
      excerpt,
      content,
      readingTime,
      wordCount,
    };
  } catch (err) {
    console.error(`Error loading post ${slug}:`, err);
    return null;
  }
}

export function getAllPosts(): Post[] {
  try {
    if (!fs.existsSync(POSTS_DIRECTORY)) {
      return [];
    }

    const files = fs.readdirSync(POSTS_DIRECTORY);
    const posts: Post[] = [];

    for (const fileName of files) {
      if (!fileName.endsWith(".md")) continue;
      const slug = fileName.replace(/\.md$/, "");
      const post = getPostBySlug(slug);
      if (post) {
        posts.push(post);
      }
    }

    return posts.sort((a, b) => {
      const dateA = a.date ? new Date(a.date).getTime() : 0;
      const dateB = b.date ? new Date(b.date).getTime() : 0;
      return dateB - dateA;
    });
  } catch (err) {
    console.error("Error reading posts directory:", err);
    return [];
  }
}

export function getAllPostSlugs(): string[] {
  try {
    if (!fs.existsSync(POSTS_DIRECTORY)) {
      return [];
    }
    return fs
      .readdirSync(POSTS_DIRECTORY)
      .filter((file) => file.endsWith(".md"))
      .map((file) => file.replace(/\.md$/, ""));
  } catch {
    return [];
  }
}
