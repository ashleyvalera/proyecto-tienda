import { useState } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';
import { CATEGORY_META } from '@domain/shared/store.constants';
import type { Product } from './data';

export function Editor({
  item,
  client,
  close,
  saved,
}: {
  item?: Product;
  client: SupabaseClient;
  close: () => void;
  saved: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [image, setImage] = useState(item?.image_url ?? '');
  async function save(event: React.SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const element = event.currentTarget;
    const form = new FormData(element);
    const value = (key: string) => String(form.get(key) ?? '').trim();
    const number = (key: string) => (value(key) ? Number(value(key)) : null);
    const price = number('price');
    const before = number('before');
    if (!value('name') || !value('brand') || !value('subtype'))
      return setError('Completa nombre, marca y tipo.');
    if (before !== null && (price === null || before <= price))
      return setError('El precio anterior debe superar al precio de venta.');
    const file = form.get('photo') as File;
    if (!file.size && !image) return setError('Selecciona una foto.');
    if (
      file.size &&
      (file.size > 5242880 || !['image/png', 'image/jpeg', 'image/webp'].includes(file.type))
    ) {
      return setError('Usa una imagen JPG, PNG o WebP de hasta 5 MB.');
    }
    setBusy(true);
    setError('');
    try {
      let url = image;
      if (file.size) {
        const bucket = client.storage.from('mathi-products');
        const path = crypto.randomUUID() + '.' + file.type.split('/')[1];
        const upload = await bucket.upload(path, file);
        if (upload.error) throw upload.error;
        url = bucket.getPublicUrl(path).data.publicUrl;
        setImage(url);
        const input = element.elements.namedItem('photo');
        if (input instanceof HTMLInputElement) input.value = '';
      }
      const patch = {
        name: value('name'),
        category: value('category'),
        subtype: value('subtype'),
        brand: value('brand'),
        device_model: value('model') || null,
        price,
        compare_at_price: before,
        stock_quantity: number('stock'),
        image_url: url,
        published: form.has('published'),
        featured: form.has('featured'),
        supports_mica_addon: form.has('mica'),
        mica_addon_price: number('extra') ?? 10,
      };
      const slug = value('name')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');
      const products = client.from('products');
      const query = item
        ? products.update(patch).eq('id', item.id).eq('updated_at', item.updated_at)
        : products.insert({
            ...patch,
            slug: (slug || 'producto') + '-' + crypto.randomUUID().slice(0, 8),
            review_count: 0,
          });
      const { error: writeError } = await query.select('id').single();
      if (writeError) throw writeError;
      saved();
    } catch {
      setError(
        'No se pudo guardar. Revisa la imagen y actualiza el inventario por si cambió el stock.',
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={save} className="card editor">
      <h2>{item ? 'Editar producto' : 'Nuevo producto'}</h2>
      <fieldset disabled={busy} className="grid gap-4 sm:grid-cols-2">
        <label>
          Nombre
          <input name="name" required minLength={2} maxLength={120} defaultValue={item?.name} />
        </label>
        <label>
          Categoría
          <select name="category" defaultValue={item?.category}>
            {Object.entries(CATEGORY_META).map(([id, meta]) => (
              <option key={id} value={id}>
                {meta.label}
              </option>
            ))}
          </select>
        </label>
        <label>
          Tipo
          <input name="subtype" required defaultValue={item?.subtype} />
        </label>
        <label>
          Marca
          <input name="brand" required defaultValue={item?.brand ?? 'Universal'} />
        </label>
        <label>
          Modelo compatible
          <input name="model" defaultValue={item?.device_model ?? ''} />
        </label>
        <label>
          Unidades disponibles
          <input
            name="stock"
            type="number"
            min="0"
            max="1000000"
            required
            defaultValue={item?.stock_quantity ?? ''}
          />
        </label>
        <label>
          Precio (S/)
          <input
            name="price"
            type="number"
            min="0"
            step="0.01"
            placeholder="Vacío para cotizar"
            defaultValue={item?.price ?? ''}
          />
        </label>
        <label>
          Precio anterior (S/)
          <input
            name="before"
            type="number"
            min="0"
            step="0.01"
            defaultValue={item?.compare_at_price ?? ''}
          />
        </label>
        <label>
          Foto · JPG, PNG o WebP hasta 5 MB
          <input type="file" name="photo" accept="image/png,image/jpeg,image/webp" />
        </label>
        <label>
          Adicional por mica (S/)
          <input
            name="extra"
            type="number"
            min="0"
            step="0.01"
            required
            defaultValue={item?.mica_addon_price ?? 10}
          />
        </label>
        {image && <img src={image} alt="Foto actual" className="size-20 rounded-xl object-cover" />}
        <div className="flex flex-wrap gap-4 sm:col-span-2">
          <label>
            <input type="checkbox" name="published" defaultChecked={item?.published ?? true} />{' '}
            Publicado
          </label>
          <label>
            <input type="checkbox" name="featured" defaultChecked={item?.featured} /> Destacado
          </label>
          <label>
            <input type="checkbox" name="mica" defaultChecked={item?.supports_mica_addon} />{' '}
            Permitir mica
          </label>
        </div>
        {error && <p role="alert">{error}</p>}
        <div className="flex gap-3 sm:col-span-2">
          <button className="primary">{busy ? 'Guardando…' : 'Guardar producto'}</button>
          <button type="button" onClick={close}>
            Cancelar
          </button>
        </div>
      </fieldset>
    </form>
  );
}
