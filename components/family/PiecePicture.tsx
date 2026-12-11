import { shippedThumbnail } from "@/lib/shop/pictures";

/** One piece's shipped picture, with nothing of the shop's behind it. */
export default function PiecePicture({ id, className, lazy = false }: { id: string; className?: string; lazy?: boolean }) {
  // eslint-disable-next-line @next/next/no-img-element -- a small static picture from public/shop-thumbs
  return <img className={className} src={shippedThumbnail(id)} alt="" draggable={false} decoding="async" loading={lazy ? "lazy" : undefined} width={160} height={160} />;
}
