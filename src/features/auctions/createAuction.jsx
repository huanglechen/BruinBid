import { useState } from "react";
import { useNavigate } from "react-router-dom";
import Layout from "../../components/Layout";
import ErrorMessage from "../../components/ErrorMessage";
import { useAuth } from "../../context/AuthContext";

const MAX_STARTING_BID = 99999;
const MAX_TITLE_LENGTH = 35;
const MAX_DESCRIPTION_LENGTH = 500;
const MAX_IMAGES = 5;

const initialForm = {
  title: "",
  description: "",
  startingBid: "",
  endTime: "",
  minIncrement: "1",
};

function toSqlDateTime(value) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString().slice(0, 19).replace("T", " ");
}

function toLocalInputValue(date = new Date()) {
  const pad = (num) => String(num).padStart(2, "0");
  const year = date.getFullYear();
  const month = pad(date.getMonth() + 1);
  const day = pad(date.getDate());
  const hours = pad(date.getHours());
  const minutes = pad(date.getMinutes());
  return `${year}-${month}-${day}T${hours}:${minutes}`;
}

export default function CreateAuction() {
  const [form, setForm] = useState(initialForm);
  const [images, setImages] = useState([]);
  const [imagePreviews, setImagePreviews] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const navigate = useNavigate();
  const { user } = useAuth();
  const minEndTimeValue = toLocalInputValue();

  const handleChange = (event) => {
    const { name, value } = event.target;
    let nextValue = value;
    if (name === "endTime" && value) {
      const [year, ...rest] = value.split("-");
      if (year && year.length > 4) {
        nextValue = `${year.slice(0, 4)}-${rest.join("-")}`;
      }
    }
    setForm((prev) => ({ ...prev, [name]: nextValue }));
  };

  const handleImageChange = (event) => {
    const files = Array.from(event.target.files);
    if (files.length === 0) {
      return;
    }
    const validFiles = files.filter((file) => {
      const isValidType = file.type === "image/jpeg" || file.type === "image/png" || file.type === "image/jpg";
      const isValidSize = file.size <= 5 * 1024 * 1024; // 5MB max
      return isValidType && isValidSize;
    });

    if (validFiles.length === 0) {
      setError("Please select only JPG or PNG images (max 5MB each).");
      return;
    }

    const totalImages = images.length + validFiles.length;
    if (totalImages > MAX_IMAGES) {
      setError(`You can upload a maximum of ${MAX_IMAGES} images.`);
      return;
    }

    const newImages = [...images, ...validFiles];
    setImages(newImages);

    // Create previews
    const newPreviews = validFiles.map((file) => URL.createObjectURL(file));
    setImagePreviews((prev) => [...prev, ...newPreviews]);

    // Reset input
    event.target.value = "";
  };

  const removeImage = (index) => {
    const newImages = images.filter((_, i) => i !== index);
    const newPreviews = imagePreviews.filter((_, i) => i !== index);
    
    // Revoke object URL to free memory
    URL.revokeObjectURL(imagePreviews[index]);
    
    setImages(newImages);
    setImagePreviews(newPreviews);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");

    const sellerId = Number(user?.user_id);
    const startingBid = Number(form.startingBid);
    const normalizedEndTime = toSqlDateTime(form.endTime);
    const minIncrement = Number(form.minIncrement);
    const title = form.title.trim();
    const description = form.description.trim();

    if (!Number.isInteger(sellerId) || sellerId <= 0) {
      setError("You must be logged in to create auctions.");
      return;
    }
    if (!title) {
      setError("Title is required.");
      return;
    }
    if (title.length > MAX_TITLE_LENGTH) {
      setError(`Title cannot exceed ${MAX_TITLE_LENGTH} characters.`);
      return;
    }
    if (!description) {
      setError("Description is required.");
      return;
    }
    if (description.length > MAX_DESCRIPTION_LENGTH) {
      setError(`Description cannot exceed ${MAX_DESCRIPTION_LENGTH} characters.`);
      return;
    }
    if (!Number.isFinite(startingBid) || startingBid < 0) {
      setError("Starting bid must be a non-negative number.");
      return;
    }
    if (startingBid > MAX_STARTING_BID) {
      setError(`Starting bid cannot exceed $${MAX_STARTING_BID.toLocaleString()}.`);
      return;
    }
    if (!normalizedEndTime) {
      setError("Please provide a valid end time.");
      return;
    }
    const endDate = new Date(form.endTime);
    if (Number.isNaN(endDate.getTime()) || endDate <= new Date()) {
      setError("End time must be in the future.");
      return;
    }
    if (!Number.isInteger(minIncrement) || minIncrement < 1) {
      setError("Minimum increment must be an integer of at least 1.");
      return;
    }
    if (minIncrement > startingBid) {
      setError("Minimum increment cannot exceed the starting bid.");
      return;
    }

    setLoading(true);
    try {
      const token = localStorage.getItem("bruinbid:token");
      // Create FormData for multipart/form-data upload
      // SECURITY: seller_id is now derived from JWT token on server
      const formData = new FormData();
      formData.append("title", title);
      formData.append("description", description);
      formData.append("starting_bid", startingBid);
      formData.append("end_time", normalizedEndTime);
      formData.append("category_id", "");
      formData.append("min_increment", minIncrement);
      
      // Append images
      images.forEach((image, index) => {
        formData.append(`images`, image);
      });

      const response = await fetch("/api/auctions", {
        method: "POST",
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        body: formData,
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ error: "Failed to create auction." }));
        throw new Error(errorData.error || "Failed to create auction.");
      }

      navigate("/");
    } catch (err) {
      setError(err?.message || "Failed to create auction.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Layout
      title="Create Auction"
      subtitle="Provide all required fields (*) to list a new auction entry."
      maxWidth={760}
    >
      <form
        onSubmit={handleSubmit}
        style={{
          border: "1px solid #e0e0e0",
          borderRadius: 16,
          padding: 24,
          background: "#fff",
          boxShadow: "0 12px 30px rgba(0,0,0,0.04)",
          display: "flex",
          flexDirection: "column",
          gap: 24,
        }}
      >
        <section>
          <h3 style={{ marginBottom: 12 }}>Listing details</h3>
          <div style={{ display: "grid", gap: 16 }}>
            <label>
              <span>
                Title <span style={{ color: "#d32f2f" }}>*</span>
              </span>
              <input
                name="title"
                value={form.title}
                onChange={handleChange}
                required
                maxLength={MAX_TITLE_LENGTH}
                style={{ width: "100%", marginTop: 4 }}
              />
              <small style={{ color: "#666" }}>{form.title.length}/{MAX_TITLE_LENGTH} characters</small>
            </label>
            <label>
              <span>
                Description <span style={{ color: "#d32f2f" }}>*</span>
              </span>
              <textarea
                name="description"
                value={form.description}
                onChange={handleChange}
                rows={4}
                required
                maxLength={MAX_DESCRIPTION_LENGTH}
                style={{ width: "100%", marginTop: 4, resize: "vertical" }}
              />
              <small style={{ color: "#666" }}>{form.description.length}/{MAX_DESCRIPTION_LENGTH} characters</small>
            </label>
          </div>
        </section>

        <section>
          <h3 style={{ marginBottom: 12 }}>Images</h3>
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <label>
              <input
                type="file"
                accept="image/jpeg,image/jpg,image/png"
                multiple
                onChange={handleImageChange}
                disabled={images.length >= MAX_IMAGES}
                style={{ marginTop: 4 }}
              />
              <small style={{ color: "#666", display: "block", marginTop: 4 }}>
                Upload up to {MAX_IMAGES} images (JPG or PNG, max 5MB each). First image will be used as cover.
              </small>
            </label>
            {imagePreviews.length > 0 && (
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(120px, 1fr))", gap: 12 }}>
                {imagePreviews.map((preview, index) => (
                  <div
                    key={index}
                    style={{
                      position: "relative",
                      border: "1px solid #e0e0e0",
                      borderRadius: 8,
                      overflow: "hidden",
                      aspectRatio: "1",
                    }}
                  >
                    <img
                      src={preview}
                      alt={`Preview ${index + 1}`}
                      style={{ width: "100%", height: "100%", objectFit: "cover" }}
                    />
                    <button
                      type="button"
                      onClick={() => removeImage(index)}
                      style={{
                        position: "absolute",
                        top: 4,
                        right: 4,
                        background: "rgba(0,0,0,0.7)",
                        color: "#fff",
                        border: "none",
                        borderRadius: "50%",
                        width: 24,
                        height: 24,
                        cursor: "pointer",
                        fontSize: 16,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      ×
                    </button>
                    {index === 0 && (
                      <div
                        style={{
                          position: "absolute",
                          bottom: 4,
                          left: 4,
                          background: "rgba(26,35,126,0.9)",
                          color: "#fff",
                          padding: "2px 6px",
                          borderRadius: 4,
                          fontSize: 10,
                          fontWeight: 600,
                        }}
                      >
                        Cover
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
            {images.length > 0 && (
              <small style={{ color: "#666" }}>
                {images.length}/{MAX_IMAGES} images selected
              </small>
            )}
          </div>
        </section>

        <section>
          <h3 style={{ marginBottom: 12 }}>Pricing & schedule</h3>
          <div style={{ display: "grid", gap: 16, gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))" }}>
            <label>
              <span>
                Starting Bid <span style={{ color: "#d32f2f" }}>*</span>
              </span>
              <input
                name="startingBid"
                type="number"
                min="0"
                max={MAX_STARTING_BID}
                step="1"
                value={form.startingBid}
                onChange={handleChange}
                required
                style={{ width: "100%", marginTop: 4 }}
              />
              <small style={{ color: "#666" }}>Maximum allowed: ${MAX_STARTING_BID.toLocaleString()}</small>
            </label>
            <label>
              <span>
                Minimum Bid Increment (≥1) <span style={{ color: "#d32f2f" }}>*</span>
              </span>
              <input
                name="minIncrement"
                type="number"
                min="1"
                max={form.startingBid || undefined}
                step="1"
                value={form.minIncrement}
                onChange={handleChange}
                required
                style={{ width: "100%", marginTop: 4 }}
              />
              {form.startingBid ? <small style={{ color: "#666" }}>Must be ≤ starting bid.</small> : null}
            </label>
            <label>
              <span>
                End Time <span style={{ color: "#d32f2f" }}>*</span>
              </span>
              <input
                name="endTime"
                type="datetime-local"
                min={minEndTimeValue}
                max="9999-12-31T23:59"
                value={form.endTime}
                onChange={handleChange}
                required
                style={{ width: "100%", marginTop: 4 }}
              />
            </label>
          </div>
        </section>

        <ErrorMessage>{error}</ErrorMessage>

        <button type="submit" disabled={loading} className="nav-pill nav-pill--primary" style={{ alignSelf: "flex-start" }}>
          {loading ? "Creating..." : "Create Auction"}
        </button>
      </form>
    </Layout>
  );
}
