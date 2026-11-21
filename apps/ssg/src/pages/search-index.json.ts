import type { APIRoute } from 'astro';
import { searchIndex } from '@gallery/data';
import { gallery } from '../lib/data';

export const GET: APIRoute = () => new Response(JSON.stringify(searchIndex(gallery().entries)));
