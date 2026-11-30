import { useNavigate } from "react-router-dom";
import { Compass } from "lucide-react";
import StateMessage from "@/components/StateMessage";

export default function NotFound() {
  const navigate = useNavigate();
  return (
    <div className="max-w-2xl space-y-4">
      <h1 className="text-2xl font-bold tracking-tight">Page not found</h1>
      <StateMessage
        variant="empty"
        icon={Compass}
        title="This page doesn't exist."
        body="Check the address, or start again from the home page."
        primary={{ label: "Go to Home", onClick: () => navigate("/") }}
      />
    </div>
  );
}
