import type { Metadata } from "next";
import { BlogPostDe, postMetadataDe } from "@/components/blog-de";
import { postsDe } from "@/lib/blog-de";

export const dynamicParams = false;
export const generateStaticParams = () => postsDe.map((post) => ({ slug: post.slug }));

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return postMetadataDe((await params).slug);
}

export default async function Page({ params }: Props) {
  return <BlogPostDe slug={(await params).slug} />;
}
