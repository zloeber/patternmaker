import { existsSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const skillsRoot = path.join(root, '.agents', 'skills');

function listSkillDirs(dir) {
  return readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name);
}

function read(file) {
  return readFileSync(file, 'utf8');
}

const issues = [];
const skillDirs = listSkillDirs(skillsRoot);

if (skillDirs.length === 0) {
  issues.push('No skills found under .agents/skills');
}

function parseFrontmatter(source, dir) {
  if (!source.startsWith('---\n')) {
    issues.push(`${dir}/SKILL.md is missing YAML frontmatter`);
    return null;
  }
  const end = source.indexOf('\n---', 3);
  if (end === -1) {
    issues.push(`${dir}/SKILL.md frontmatter is not terminated by a closing '---' line`);
    return null;
  }
  const block = source.slice(4, end);
  const fields = {};
  for (const line of block.split('\n')) {
    const match = line.match(/^([A-Za-z0-9_-]+):\s*(.*)$/);
    if (match) fields[match[1]] = match[2].trim();
  }
  return fields;
}

for (const dir of skillDirs) {
  const skillFile = path.join(skillsRoot, dir, 'SKILL.md');
  if (!existsSync(skillFile)) {
    issues.push(`Missing SKILL.md for skill directory: ${dir}`);
    continue;
  }

  const source = read(skillFile);
  const frontmatter = parseFrontmatter(source, dir);

  if (frontmatter) {
    const name = frontmatter['name'];
    const description = frontmatter['description'];
    if (!name) {
      issues.push(`${dir}/SKILL.md frontmatter is missing 'name'`);
    } else if (name !== dir) {
      issues.push(
        `${dir}/SKILL.md frontmatter name '${name}' does not match directory name '${dir}' ` +
          `(npx skills add --skill ${name} would not resolve this skill)`,
      );
    }
    if (!description) {
      issues.push(`${dir}/SKILL.md frontmatter is missing 'description'`);
    } else if (description.length > 500) {
      issues.push(`${dir}/SKILL.md frontmatter description is longer than 500 characters`);
    }
  }

  for (const section of ['# ', '## Goal', '## Workflow', '## Best practices']) {
    if (!source.includes(section)) {
      issues.push(`${dir}/SKILL.md is missing section: ${section}`);
    }
  }

  if (!source.includes('npx skills')) {
    issues.push(`${dir}/SKILL.md should document the npx skills install flow`);
  }
}

const rootReadme = path.join(root, 'README.md');
if (!existsSync(rootReadme)) {
  issues.push('README.md is missing');
} else {
  const readme = read(rootReadme);
  if (!readme.includes('npx skills')) {
    issues.push('README.md should include npx skills installation instructions');
  }
  if (!readme.includes('complexity-eater')) {
    issues.push('README.md should mention the complexity-eater use case');
  }
}

const docsIndex = path.join(root, 'docs', 'index.md');
if (!existsSync(docsIndex)) {
  issues.push('docs/index.md is missing');
} else {
  const docs = read(docsIndex);
  if (!docs.includes('complexity-eater')) {
    issues.push('docs/index.md should reference complexity-eater');
  }
  if (!docs.includes('<svg') && !docs.includes('```mermaid')) {
    issues.push('docs/index.md should include a diagram');
  }
}

if (issues.length > 0) {
  console.error('Patternmaker skill validation failed:');
  for (const issue of issues) {
    console.error(`- ${issue}`);
  }
  process.exit(1);
}

console.log(`Validated ${skillDirs.length} skill(s) and generated project docs.`);
