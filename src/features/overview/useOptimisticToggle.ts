import { useMutation, type QueryKey } from '@tanstack/react-query';

import { notify, useErrorText } from '@/components/shared/feedback';
import { queryClient } from '@/services/queryClient';

/**
 * An on/off switch on a cached list: flips the row at once, sends the change,
 * and puts the old value back if the server refuses.
 */
export function useOptimisticToggle<T>(opts: {
  queryKey: QueryKey;
  /** Which row a change belongs to. */
  match: (row: T, target: T) => boolean;
  /** The row with the new value applied. */
  apply: (row: T, value: boolean) => T;
  send: (row: T, value: boolean) => Promise<void>;
}) {
  const errorText = useErrorText();
  const mutation = useMutation({
    mutationFn: ({ row, value }: { row: T; value: boolean }) => opts.send(row, value),
    onMutate: async ({ row, value }) => {
      await queryClient.cancelQueries({ queryKey: opts.queryKey });
      const previous = queryClient.getQueryData<T[]>(opts.queryKey);
      queryClient.setQueryData<T[]>(opts.queryKey, (rows) => rows?.map((r) => (opts.match(r, row) ? opts.apply(r, value) : r)));
      return { previous };
    },
    onError: (e, _vars, ctx) => {
      queryClient.setQueryData(opts.queryKey, ctx?.previous);
      notify(errorText(e));
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: opts.queryKey }),
  });
  return (row: T, value: boolean) => mutation.mutate({ row, value });
}
