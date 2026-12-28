import matter from 'gray-matter';
import { dropNulls } from './utils';

/**
 * Splits a Markdown file into frontmatter and body, ignoring fields the CMS left as null.
 */
export function parseFrontmatter(fileContents: string) {
  const { data, content } = matter(fileContents);
  return { data: dropNulls(data) as typeof data, content };
}
