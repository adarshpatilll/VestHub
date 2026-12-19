import { Helmet } from "react-helmet-async";

const siteUrl = "https://vesthub.vercel.app";

const Seo = ({ title, description, image = "/icons/icon-512.png" }) => {
   const pageUrl = new URL(window.location.pathname, siteUrl).href;
   const imageUrl = new URL(image, siteUrl).href;

   return (
      <Helmet>
         <title>{title}</title>
         <link rel="canonical" href={pageUrl} />
         <meta name="description" content={description} />

         {/* Open Graph */}
         <meta property="og:title" content={title} />
         <meta property="og:description" content={description} />
         <meta property="og:image" content={imageUrl} />
         <meta property="og:type" content="website" />
         <meta property="og:url" content={pageUrl} />

         {/* Twitter */}
         <meta name="twitter:card" content="summary_large_image" />
         <meta name="twitter:title" content={title} />
         <meta name="twitter:description" content={description} />
         <meta name="twitter:image" content={imageUrl} />
      </Helmet>
   );
};

export default Seo;
