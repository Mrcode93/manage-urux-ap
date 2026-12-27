import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { HeaderButton } from '@/components/layout/HeaderButton';
import { ProjectScreen } from '@/components/layout/ProjectScreen';
import { confirmAction, notify, useErrorText } from '@/components/shared/feedback';
import { FormSheet, fv, type FieldSpec, type FormValues } from '@/components/shared/FormSheet';
import { AppButton, AppInput, Badge, Chip, ChipRow, Switch } from '@/components/ui';
import { keys } from '@/features/overview/hooks';
import { PagedList } from '@/features/overview/PagedList';
import { urfitAdminApi } from '@/features/urfit/adminApi';
import { PRODUCT_CATEGORIES, urfitApi, type ProductCategory, type UrfitProduct } from '@/features/urfit/api';
import { useLanguage } from '@/hooks/useDirection';
import { queryClient } from '@/services/queryClient';
import { formatMoney } from '@/utils/format';

type Filter = ProductCategory | 'all';
/** The list rows carry every product field; only the ones the type names are typed. */
type FullProduct = UrfitProduct & { description?: string; tags?: string[] };

export default function UrfitProductsScreen() {
  const { t } = useTranslation();
  const errorText = useErrorText();
  const [category, setCategory] = useState<Filter>('all');
  const cat = category === 'all' ? undefined : category;
  // undefined = closed, null = new product
  const [form, setForm] = useState<FullProduct | null>();

  const fields: FieldSpec[] = [
    { key: 'images', label: t('common.images'), kind: 'image', multiple: true, upload: urfitAdminApi.uploadProductImage },
    { key: 'name', label: t('common.name'), kind: 'text', required: true },
    { key: 'category', label: t('uProducts.category'), kind: 'select', required: true, options: PRODUCT_CATEGORIES.map((c) => ({ value: c, label: t(`products.categories.${c}`) })) },
    { key: 'price', label: `${t('products.price')} (${t('common.iqd')})`, kind: 'number', required: true },
    { key: 'originalPrice', label: t('uProducts.originalPrice'), kind: 'number' },
    { key: 'stock', label: t('products.stockLabel'), kind: 'number', required: true },
    { key: 'brand', label: t('uProducts.brand'), kind: 'text' },
    { key: 'description', label: t('common.description'), kind: 'multiline' },
    { key: 'tags', label: t('uProducts.tags'), kind: 'text', hint: t('uProducts.tagsHint') },
    { key: 'isFeatured', label: t('products.featured'), kind: 'switch' },
    { key: 'isActive', label: t('uProducts.visible'), kind: 'switch' },
  ];
  const save = async (v: FormValues) => {
    await urfitAdminApi.saveProduct(form?._id, {
      name: fv.str(v.name),
      price: fv.num(v.price) ?? 0,
      // null clears an old discount; a missing field would leave it.
      originalPrice: fv.num(v.originalPrice) ?? null,
      category: fv.str(v.category) as ProductCategory,
      description: fv.str(v.description),
      stock: fv.num(v.stock) ?? 0,
      isActive: fv.bool(v.isActive),
      isFeatured: fv.bool(v.isFeatured),
      brand: fv.optStr(v.brand),
      images: fv.list(v.images),
      tags: fv.str(v.tags).split(',').map((x) => x.trim()).filter(Boolean),
    });
    await queryClient.invalidateQueries({ queryKey: ['urfit', 'products'] });
    void queryClient.invalidateQueries({ queryKey: keys.urfitStats });
    void notify(t('common.saved'));
  };
  const remove = async (p: UrfitProduct) => {
    if (!(await confirmAction({ title: t('common.delete'), message: t('common.deleteConfirm', { name: p.name }), confirmLabel: t('common.delete'), destructive: true }))) return;
    try {
      const res = await urfitAdminApi.deleteProduct(p._id);
      await queryClient.invalidateQueries({ queryKey: ['urfit', 'products'] });
      void notify(res?.softDeleted ? t('uProducts.softDeleted') : t('common.deleted'));
    } catch (e) {
      void notify(errorText(e));
    }
  };

  return (
    <ProjectScreen project="urfit" title={t('products.title')} subtitle={t('products.desc')} trailing={<HeaderButton icon="plus" label={t('uProducts.add')} onPress={() => setForm(null)} />}>
      <PagedList<UrfitProduct>
        queryKey={(search) => keys.urfitProducts(search, category)}
        fetchPage={(page, search) => urfitApi.products(page, search, cat)}
        searchPlaceholder={t('products.search')}
        emptyIcon="cart"
        header={
          <ChipRow>
            {(['all', ...PRODUCT_CATEGORIES] as Filter[]).map((c) => (
              <Chip key={c} label={c === 'all' ? t('common.all') : t(`products.categories.${c}`)} selected={c === category} onPress={() => setCategory(c)} />
            ))}
          </ChipRow>
        }
        renderItem={(p) => <ProductRow product={p} onEdit={() => setForm(p)} onDelete={() => void remove(p)} />}
      />
      <FormSheet
        visible={form !== undefined}
        title={form ? form.name : t('uProducts.add')}
        fields={fields}
        initial={
          form
            ? {
                images: form.images ?? [],
                name: form.name,
                category: form.category,
                price: String(form.price),
                originalPrice: form.originalPrice != null ? String(form.originalPrice) : '',
                stock: String(form.stock),
                brand: form.brand ?? '',
                description: form.description ?? '',
                tags: (form.tags ?? []).join(', '),
                isFeatured: form.isFeatured,
                isActive: form.isActive,
              }
            : { images: [], category: 'equipment', isActive: true, isFeatured: false }
        }
        submitLabel={form ? t('common.save') : t('common.create')}
        onSubmit={save}
        onClose={() => setForm(undefined)}
      />
    </ProjectScreen>
  );
}

/** A product with its on/off switch; click to edit price and stock in place. */
function ProductRow({ product, onEdit, onDelete }: { product: UrfitProduct; onEdit: () => void; onDelete: () => void }) {
  const { t } = useTranslation();
  const lang = useLanguage();
  const errorText = useErrorText();
  const [local, setLocal] = useState(product);
  const [editing, setEditing] = useState(false);
  const [price, setPrice] = useState(String(product.price));
  const [stock, setStock] = useState(String(product.stock));

  const update = useMutation({
    mutationFn: (body: Parameters<typeof urfitApi.updateProduct>[1]) => urfitApi.updateProduct(product._id, body),
    // Optimistic on the row; roll back if the server refuses.
    onMutate: (body) => {
      const previous = local;
      setLocal({ ...local, ...body });
      return { previous };
    },
    onError: (e, _b, ctx) => {
      if (ctx) setLocal(ctx.previous);
      void notify(errorText(e));
    },
    onSuccess: () => {
      setEditing(false);
      void queryClient.invalidateQueries({ queryKey: ['urfit', 'products'] });
      void queryClient.invalidateQueries({ queryKey: keys.urfitStats });
    },
  });

  const iqd = t('common.iqd');
  return (
    <div className={local.isActive ? '' : 'opacity-70'}>
      <div
        role="button"
        tabIndex={0}
        onClick={() => setEditing((v) => !v)}
        onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && setEditing((v) => !v)}
        className="flex cursor-pointer items-center gap-3 px-4 py-3 transition-colors hover:bg-surface"
      >
        {local.images?.[0] ? (
          <img src={local.images[0]} alt="" loading="lazy" className="size-14 shrink-0 rounded-lg bg-surface object-cover" />
        ) : (
          <div className="size-14 shrink-0 rounded-lg bg-surface" />
        )}
        <div className="min-w-0 flex-1">
          <p className="line-clamp-2 text-sm font-semibold text-ink">{local.name}</p>
          <p className="text-[13px] text-ink-2">{[formatMoney(local.price, iqd, lang), t(`products.categories.${local.category}`)].join(' · ')}</p>
          <div className="mt-1 flex flex-wrap gap-1">
            {local.stock <= 0 ? <Badge label={t('products.outOfStock')} tone="danger" /> : <Badge label={t('products.stock', { count: local.stock })} tone={local.stock < 5 ? 'warning' : 'neutral'} />}
            {local.isFeatured ? <Badge label={t('products.featured')} tone="accent" /> : null}
            {!local.isActive ? <Badge label={t('products.hidden')} tone="neutral" /> : null}
          </div>
        </div>
        <Switch label={local.name} value={local.isActive} onValueChange={(isActive) => update.mutate({ isActive })} />
      </div>
      {editing ? (
        <div className="flex flex-wrap items-end gap-2 px-4 pb-4">
          <AppInput label={`${t('products.price')} (${iqd})`} value={price} onChangeText={setPrice} keyboardType="number-pad" className="w-44" />
          <AppInput label={t('products.stockLabel')} value={stock} onChangeText={setStock} keyboardType="number-pad" className="w-32" />
          <AppButton
            label={t('products.save')}
            icon="check"
            loading={update.isPending}
            disabled={!(Number(price) >= 0 && Number(stock) >= 0) || price === '' || stock === ''}
            onPress={() => update.mutate({ price: Math.round(Number(price)), stock: Math.round(Number(stock)) })}
          />
          <div className="ms-auto flex gap-2">
            <AppButton label={t('uProducts.editAll')} icon="edit" variant="secondary" onPress={onEdit} />
            <AppButton label={t('common.delete')} icon="trash" variant="danger" onPress={onDelete} />
          </div>
        </div>
      ) : null}
    </div>
  );
}
