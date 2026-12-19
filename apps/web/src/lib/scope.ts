/**
 * The repository scope: the repository picked in the top bar, kept in `?repo=`
 * on every page. null means all repositories.
 */
import { useSearchParams } from 'react-router'
import { repositoryById } from '@/data/base'

/** The scoped repository id, or null for all. An unknown id counts as all. */
export function useRepoScope(): string | null {
  const repo = useSearchParams()[0].get('repo')
  return repo && repositoryById(repo) ? repo : null
}

/** The items that belong to the scope (findings, fixes, scans, usage records). */
export const inScope = <T extends { repositoryId: string }>(items: readonly T[], repo: string | null): T[] =>
  items.filter((item) => !repo || item.repositoryId === repo)
