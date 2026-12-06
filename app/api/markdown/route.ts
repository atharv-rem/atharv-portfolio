import { NextRequest, NextResponse } from "next/server";
import { getLatestCommit } from "@/lib/get-latest-commit";
import { getProjects } from "@/lib/get-repo-details";
import { getAllPosts, getPostBySlug } from "@/lib/posts";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const requestPath = searchParams.get("path") || "/";

  let markdown = "";

  try {
    if (requestPath === "/") {
      let latestCommitStr = "";
      try {
        const repo = await getLatestCommit();
        const commit = repo.defaultBranchRef?.target;
        if (commit) {
          latestCommitStr = `\n### Recent Contribution
- **Repository**: [${repo.name}](${commit.url}) (\`${commit.oid.slice(0, 7)}\`)
- **Message**: ${commit.message}
- **Date**: ${new Date(commit.committedDate).toLocaleString()}
`;
        }
      } catch (err) {
        console.error("Error fetching latest commit for markdown:", err);
      }

      markdown = `# Atharv Remeshan
Full-stack developer building scalable products with a focus on product design, system architecture, and creating impactful user experiences.

## Links
- **GitHub**: [github.com/atharv-rem](https://github.com/atharv-rem)
- **Twitter**: [x.com/atharv_rem](https://x.com/atharv_rem)
- **Instagram**: [instagram.com/atharv_remeshan](https://www.instagram.com/atharv_remeshan/)
- **LinkedIn**: [linkedin.com/in/atharv-rem](https://www.linkedin.com/in/atharv-rem/)
- **Threads**: [threads.net/@atharv_remeshan](https://www.threads.net/@atharv_remeshan)
${latestCommitStr}
## Navigation
- [Projects](/projects)
- [Blog](/blog)
`;
    } else if (requestPath === "/projects") {
      let projectsSection = "";
      try {
        const { featured, experimental } = await getProjects();
        
        projectsSection += "## Featured Projects\n\n";
        featured.forEach((p) => {
          const tech = p.languagesList.length ? ` (${p.languagesList.join(", ")})` : "";
          projectsSection += `### [${p.name}](${p.url})\n${p.description || "No description provided."}${tech}\n\n`;
        });

        projectsSection += "## Experimental Projects\n\n";
        experimental.forEach((p) => {
          const tech = p.languagesList.length ? ` (${p.languagesList.join(", ")})` : "";
          projectsSection += `### [${p.name}](${p.url})\n${p.description || "No description provided."}${tech}\n\n`;
        });
      } catch (err) {
        console.error("Error fetching projects for markdown:", err);
        projectsSection = "_Failed to load projects list._";
      }

      markdown = `# Projects - Atharv Remeshan

${projectsSection}
---
- [Back to Home](/)
`;
    } else if (requestPath === "/blog") {
      const posts = getAllPosts();
      let postsSection = "";
      if (posts.length === 0) {
        postsSection = "_No posts published yet._\n\n";
      } else {
        posts.forEach((p) => {
          const dateStr = p.formattedDate ? ` (${p.formattedDate})` : "";
          postsSection += `### [${p.title}](/blog/${p.slug})${dateStr}\n${p.excerpt || ""}\n\n`;
        });
      }

      markdown = `# Blog - Atharv Remeshan

Thoughts on engineering, systems architecture, and building products.

${postsSection}---
- [Back to Home](/)
`;
    } else if (requestPath.startsWith("/blog/")) {
      const slug = requestPath.replace(/^\/blog\//, "");
      const post = getPostBySlug(slug);

      if (post) {
        markdown = `# ${post.title}
*Published on: ${post.formattedDate || post.date || "Unknown date"}* · *${post.readingTime}*

${post.content}

---
- [Back to Blog](/blog)
- [Back to Home](/)
`;
      } else {
        return new NextResponse("Post not found", { status: 404 });
      }
    } else {
      return new NextResponse("Not Found", { status: 404 });
    }

    return new NextResponse(markdown, {
      headers: {
        "Content-Type": "text/markdown; charset=utf-8",
        "Cache-Control": "public, max-age=3600, s-maxage=3600",
      },
    });
  } catch (error) {
    console.error("Error rendering markdown:", error);
    return new NextResponse("Internal Server Error", { status: 500 });
  }
}
