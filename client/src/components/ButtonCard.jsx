import { Link } from "react-router-dom";

const ButtonCard = ({ icon: Icon, label, onClick, to }) => {
   return to ? (
      <Link
         to={to}
         className="flex flex-col items-center justify-center gap-2 rounded-lg border border-line bg-surface p-6 transition-colors hover:bg-surface-raised"
      >
         <Icon size={28} />
         <span className="font-medium">{label}</span>
      </Link>
   ) : (
      <button
         onClick={onClick}
         className="flex flex-col items-center justify-center gap-2 rounded-lg border border-line bg-surface p-6 transition-colors hover:bg-surface-raised"
      >
         <Icon size={28} />
         <span className="font-medium">{label}</span>
      </button>
   );
};

export default ButtonCard;
