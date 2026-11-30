import type { Metadata } from "next";
import { BlogPostFr, postMetadataFr } from "@/components/blog-fr";
import { postsFr } from "@/lib/blog-fr";

export const dynamicParams = false;
export const generateStaticParams = () => postsFr.map((post) => ({ slug: post.slug }));

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return postMetadataFr((await params).slug);
}

export default async function Page({ params }: Props) {
  return <BlogPostFr slug={(await params).slug} />;
}
