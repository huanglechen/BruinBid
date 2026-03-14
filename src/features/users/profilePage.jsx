/* features/users/ProfilePage.jsx */
import { useParams, Link, NavLink, Outlet } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { useState, useEffect } from "react";
import { fetchJSON } from "../../lib/fetcher";
import "./profilePage.css"; // We will create this next

export default function ProfilePage() {
    const { user, setUser } = useAuth(); 
    const { userId } = useParams(); 
    
    // Logic: If userId param exists, it's someone else. If not, it's me.
    // EXCEPTION: If userId is explicitly my ID (e.g. /profile/1 where 1 is me), treat as self.
    const isSelf = !userId || (user && Number(userId) === user.user_id);

    const [profileUser, setProfileUser] = useState(null);
    const [bio, setBio] = useState("");
    const [bioStatus, setBioStatus] = useState("");
    const [isEditingBio, setIsEditingBio] = useState(false);

    useEffect(() => {
        if (isSelf) {
            setProfileUser(user);
        } else {
            // Fetch other user's public info
            fetchJSON(`/api/users/${userId}/public`)
                .then((data) => setProfileUser(data))
                .catch((err) => {
                    console.error(err);
                    setProfileUser({ username: "Unavailable", user_id: Number(userId) });
                });
        }
    }, [isSelf, userId, user]);

    useEffect(() => {
        if (profileUser?.bio !== undefined) {
            setBio(profileUser.bio || "");
        }
    }, [profileUser]);

    if (!profileUser || !profileUser.username || profileUser.user_id == null) {
        return <div className="p-4">Loading Profile...</div>;
    }

    const handleBioSave = async () => {
        setBioStatus("");
        try {
            const data = await fetchJSON(`/api/users/${profileUser.user_id}/bio`, {
                method: "PATCH",
                body: JSON.stringify({ bio }),
            });
            const nextBio = data?.user?.bio || "";
            setProfileUser((prev) => ({ ...prev, bio: nextBio }));
            if (isSelf && user) {
                setUser({ ...user, bio: nextBio });
            }
            setBio(nextBio);
            setBioStatus("");
            setIsEditingBio(false);
        } catch (err) {
            setBioStatus(err.message || "Failed to update bio.");
        }
    };

    return (
        <div className="profile-container">
            {/* --- HEADER SECTION --- */}
            <div className="profile-header">
                <div className="profile-avatar">
                    <div className="profile-avatar-placeholder">
                        {profileUser?.username?.trim()?.charAt(0)?.toUpperCase() ||
                          profileUser?.email?.trim()?.charAt(0)?.toUpperCase() ||
                          "B"}
                    </div>
                </div>
                <div className="profile-info">
                    <h2>{profileUser.username}</h2>
                    {isSelf ? (
                        <div className="bio-editor">
                            {isEditingBio ? (
                                <div className="bio-edit-row">
                                    <input
                                        type="text"
                                        value={bio}
                                        onChange={(e) => setBio(e.target.value.slice(0, 120))}
                                        placeholder="Tell others about your interests"
                                    />
                                    <div className="bio-actions inline">
                                        <small className="bio-counter">{bio.length}/120</small>
                                        {bioStatus ? <small className="bio-status">{bioStatus}</small> : null}
                                        <button
                                            type="button"
                                            className="msg-button"
                                            onClick={handleBioSave}
                                            disabled={bio.length > 280}
                                        >
                                            Save
                                        </button>
                                        <button
                                            type="button"
                                            className="ghost-button"
                                            onClick={() => {
                                                setBio(profileUser.bio || "");
                                                setIsEditingBio(false);
                                                setBioStatus("");
                                            }}
                                        >
                                            Cancel
                                        </button>
                                    </div>
                                </div>
                            ) : (
                                <div className="bio-row">
                                    <p className="text-muted bio-display">
                                        {profileUser.bio ? profileUser.bio : "No bio yet."}
                                    </p>
                                    <button type="button" className="ghost-button" onClick={() => setIsEditingBio(true)}>
                                        Edit
                                    </button>
                                </div>
                            )}
                        </div>
                    ) : (
                        <>
                            <p className="text-muted bio-display">
                                {profileUser.bio ? profileUser.bio : "No bio yet."}
                            </p>
                            {profileUser?.user_id != null && (
                                <Link to={`/messages?to=${profileUser.user_id}`}>
                                    <button className="msg-button">Message</button>
                                </Link>
                            )}
                        </>
                    )}
                </div>
            </div>

            {/* --- TABS SECTION --- */}
            <div className="profile-tabs">
                {isSelf ? (
                    <>
                        {/* NavLink automatically adds 'active' class when path matches */}
                        <NavLink to="/profile/my-auctions" className="tab-link">My Auctions</NavLink>
                        <NavLink to="/profile/my-bids" className="tab-link">My Bids</NavLink>
                        <NavLink to="/profile/balance" className="tab-link">My Balance</NavLink>
                    </>
                ) : (
                    <>
                        <NavLink 
                           to={`/profile/${profileUser.user_id}/auctions`} 
                           className="tab-link"
                        >
                           Posted Auctions
                        </NavLink>
                    </>
                )}
            </div>

            {/* --- CONTENT SECTION (This renders MyAuctions/BidHistory) --- */}
            <div className="profile-content">
                <Outlet />
            </div>
        </div>
    );
}
