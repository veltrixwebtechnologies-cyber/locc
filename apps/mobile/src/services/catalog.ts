import { supabase } from './supabase';
import type { DeliveryLocation } from '@/state/location';

export type Shop = {
  id: string;
  name: string;
  category: string;
  distanceKm: number;
  isOpen: boolean;
  imageUrl?: string;
};

export type CatalogProduct = {
  id: string;
  sellerId: string;
  name: string;
  price: number;
  imageUrl?: string;
  stock: number;
  category?: string;
};

export async function findShops(location: DeliveryLocation, query = '', offset = 0): Promise<Shop[]> {
  const args = {
    p_lat: location.latitude,
    p_lng: location.longitude,
    p_query: query.trim() || null,
    p_category_slug: null,
    p_limit: 20,
    p_offset: offset,
  };
  let response = await supabase.rpc('discover_nearby_shops', {
    ...args,
    p_radius_km: 7,
    p_min_results: 3,
  });
  if (response.error?.code === 'PGRST202') response = await supabase.rpc('get_customer_visible_shops', args);
  if (response.error) throw response.error;
  if (!Array.isArray(response.data)) throw new Error('Invalid shop response');
  return response.data.filter((row: Record<string, unknown>) =>
    typeof row.id === 'string' && typeof row.shop_name === 'string' && typeof row.distance_km === 'number' && Number.isFinite(row.distance_km) && row.distance_km >= 0
  ).map((row: Record<string, unknown>) => ({
    id: String(row.id),
    name: String(row.shop_name),
    category: String(row.business_type || row.category || 'Local shop'),
    distanceKm: Number(row.distance_km),
    isOpen: row.is_open === true,
    imageUrl: typeof row.storefront_image_url === 'string' ? row.storefront_image_url : undefined,
  }));
}

export async function findProducts(location: DeliveryLocation, query = '', offset = 0): Promise<CatalogProduct[]> {
  const { data, error } = await supabase.rpc('get_customer_visible_products', {
    p_lat: location.latitude,
    p_lng: location.longitude,
    p_query: query.trim() || null,
    p_category_slug: null,
    p_limit: 20,
    p_offset: offset,
  });
  if (error) throw error;
  if (!Array.isArray(data)) throw new Error('Invalid product response');
  return data.filter((row: Record<string, unknown>) =>
    typeof row.id === 'string' && typeof row.seller_id === 'string' && Number.isFinite(Number(row.selling_price))
  ).map((row: Record<string, unknown>) => ({
    id: String(row.id),
    sellerId: String(row.seller_id),
    name: String(row.name || 'Product'),
    price: Number(row.selling_price),
    imageUrl: typeof row.image_url === 'string' ? row.image_url : undefined,
    stock: Number(row.stock || 0),
    category: typeof row.category === 'string' ? row.category : undefined,
  }));
}
