import { useEffect, useState } from 'react';
import { getAppContainer } from '@application/container';
import type { Product } from '@domain/products/product.schema';

type State = {
  products: Product[];
  status: 'loading' | 'ready' | 'demo' | 'error';
};

export function useLiveProducts(featured = false) {
  const [state, setState] = useState<State>({ products: [], status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const refresh = () => setAttempt(n => n + 1);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const { productRepository, dataSource } = getAppContainer();
        const products = await (featured ? productRepository.findFeatured(6) : productRepository.findAll());
        if (active) setState({ products, status: dataSource === 'local' ? 'demo' : 'ready' });
      } catch {
        if (active) setState({ products: [], status: 'error' });
      }
    }
    void load();
    const onVisible = () => {
      if (!document.hidden) refresh();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      active = false;
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [attempt, featured]);

  const notice = (
    <div role="status" className="text-center text-sm text-zinc-600">
      {state.status === 'loading' && <p className="py-6">Cargando productos…</p>}
      {state.status === 'demo' && <p className="py-3">Catálogo de prueba. Los pedidos y consultas están deshabilitados.</p>}
      {state.status === 'error' && (
        <p className="py-6">No pudimos cargar los productos.{' '}
          <button type="button" className="underline" onClick={refresh}>Reintentar</button>
        </p>
      )}
    </div>
  );
  return { ...state, notice };
}
