import { useMutation, type QueryKey } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { chooseAction, confirmAction, notify, useErrorText } from '@/components/shared/feedback';
import { queryClient } from '@/services/queryClient';

/** Tap an item → menu with "Edit" (when `onEdit` is given) and "Delete" → confirmation → delete and refresh the list. */
export function useDeleteAction(remove: (id: string) => Promise<void>, listKey: QueryKey, onEdit?: (id: string) => void) {
  const { t } = useTranslation();
  const errorText = useErrorText();
  const mutation = useMutation({
    mutationFn: remove,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: listKey }),
    onError: (e) => notify(errorText(e)),
  });

  return async (id: string, name: string) => {
    const action = await chooseAction(name, [
      ...(onEdit ? [{ key: 'edit', label: t('common.edit') }] : []),
      { key: 'delete', label: t('content.delete'), destructive: true },
    ]);
    if (action === 'edit') onEdit?.(id);
    if (action !== 'delete') return;
    const ok = await confirmAction({ title: t('content.delete'), message: t('content.deleteConfirm', { name }), confirmLabel: t('content.delete'), destructive: true });
    if (ok) mutation.mutate(id);
  };
}
