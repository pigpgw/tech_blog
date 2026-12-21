import type { Category } from "@/types/blog";

export const mockCategories = [
  {
    id: "ai",
    name: "AI",
    slug: "ai",
    parentId: null,
    order: 1,
  },
  {
    id: "ai/prompt-engineering",
    name: "Prompt Engineering",
    slug: "prompt-engineering",
    parentId: "ai",
    order: 1,
  },
  {
    id: "javascript",
    name: "JavaScript",
    slug: "javascript",
    parentId: null,
    order: 2,
  },
  {
    id: "javascript/runtime",
    name: "Runtime",
    slug: "runtime",
    parentId: "javascript",
    order: 1,
  },
  {
    id: "backend",
    name: "Backend",
    slug: "backend",
    parentId: null,
    order: 3,
  },
  {
    id: "backend/file-processing",
    name: "File Processing",
    slug: "file-processing",
    parentId: "backend",
    order: 1,
  },
  {
    id: "category",
    name: "Category",
    slug: "category",
    parentId: null,
    order: 99,
  },
  {
    id: "category/subcategory",
    name: "Subcategory",
    slug: "subcategory",
    parentId: "category",
    order: 1,
  },
] satisfies Category[];
