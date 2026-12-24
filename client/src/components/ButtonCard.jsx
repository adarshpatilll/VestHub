import { Link } from "react-router-dom";

const ButtonCard = ({ icon: Icon, label, onClick, to }) => {
   return to ? (
      <Link
         to={to}
         className="border-line bg-surface hover:bg-surface-raised flex flex-col items-center justify-center gap-2 rounded-lg border p-6 transition-colors"
      >
         <Icon size={28} />
         <span className="font-medium">{label}</span>
      </Link>
   ) : (
      <button
         onClick={onClick}
         className="border-line bg-surface hover:bg-surface-raised flex flex-col items-center justify-center gap-2 rounded-lg border p-6 transition-colors"
      >
         <Icon size={28} />
         <span className="font-medium">{label}</span>
      </button>
   );
};

export default ButtonCard;
