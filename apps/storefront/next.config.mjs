import createNextIntlPlugin from 'next-intl/plugin';

const withNextIntl = createNextIntlPlugin('./src/i18n/request.ts');

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: 'images.unsplash.com' },
      { protocol: 'https', hostname: '*.s3.*.amazonaws.com' }, // product photos (S3)
      { protocol: 'https', hostname: '*.s3.amazonaws.com' },
      { protocol: 'https', hostname: 's3.*.amazonaws.com' }, // path-style signed URLs
    ],
  },
  transpilePackages: ['@rf/ui', '@rf/api-client', '@rf/mocks'],
};

export default withNextIntl(nextConfig);
