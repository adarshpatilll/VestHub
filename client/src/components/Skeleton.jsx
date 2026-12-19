const Skeleton = ({ className = "" }) => {
   return (
      <div
         aria-hidden="true"
         role="status"
         className={`border-line/50 animate-pulse border bg-loading ${className}`}
      />
   );
};

export default Skeleton;
