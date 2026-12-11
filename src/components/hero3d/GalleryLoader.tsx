'use client';
import dynamic from 'next/dynamic';

const ProjectGallery = dynamic(() => import('./ProjectGallery'), {
  ssr: false,
  loading: () => <div style={{ height: '700svh' }} />,
});

export default function GalleryLoader() {
  return <ProjectGallery />;
}