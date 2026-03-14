import { useAuth } from "../context/AuthContext";
import "./UserMenu.css";

export default function UserMenu() {
    const { user } = useAuth();

    return (
        <div className="user-menu-container">
            {user?.username ? <span className="greeting">Hi, {user.username}</span> : null}
        </div>
    );
}
