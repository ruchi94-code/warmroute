import { useEffect, useMemo, useState } from "react";
import {
  Snowflake,
  LayoutDashboard,
  Package,
  HeartHandshake,
  ClipboardList,
  Truck,
  BarChart3,
  Settings,
  Search,
  Bell,
  Plus,
  ArrowUpRight,
  MapPin,
  ChevronRight,
  Menu,
  X,
  Sparkles,
  PackageCheck,
  HandHeart,
} from "lucide-react";
import "./App.css";

// The API Gateway Invoke URL is configured in the project's local .env file.
// Example: VITE_API_BASE_URL=https://xxxx.execute-api.ap-south-1.amazonaws.com
const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || "").replace(/\/+$/, "");

const navigation = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "donations", label: "Donations", icon: Package },
  { id: "shelters", label: "Shelter Needs", icon: HeartHandshake },
  { id: "deliveries", label: "Deliveries", icon: Truck },
  { id: "impact", label: "Impact Reports", icon: BarChart3 },
];

// Delivery records remain preview data until the delivery module is implemented.

const deliveries = [
  {
    id: "WR-1001",
    item: "Winter Blankets",
    volunteer: "Volunteer A",
    shelter: "Hope Shelter",
    status: "In Progress",
  },
  {
    id: "WR-1002",
    item: "Woollen Jackets",
    volunteer: "Volunteer B",
    shelter: "Helping Hands Centre",
    status: "Delivered",
  },
  {
    id: "WR-1003",
    item: "Winter Sweaters",
    volunteer: "Volunteer C",
    shelter: "Community Care Home",
    status: "Pending",
  },
];

const titles = {
  overview: {
    title: "Good afternoon, Team!",
    description: "Here's what's happening across your winter relief network.",
  },
  donations: {
    title: "Donation Inventory",
    description: "Manage and track available winter essentials.",
  },
  shelters: {
    title: "Shelter Requirements",
    description: "Monitor requests and identify urgent community needs.",
  },
  deliveries: {
    title: "Delivery Management",
    description: "Track volunteers and winter relief deliveries.",
  },
  impact: {
    title: "Our Community Impact",
    description: "See the difference your winter relief network is making.",
  },
};

async function readApiResponse(response) {
  const responseText = await response.text();
  let result;

  try {
    result = responseText ? JSON.parse(responseText) : {};
  } catch {
    throw new Error("The server returned an invalid response. Please try again.");
  }

  if (!response.ok || result.success === false) {
    throw new Error(
      result.message || `Request failed with HTTP ${response.status}.`
    );
  }

  return result;
}

function App() {
  const [activeTab, setActiveTab] = useState("overview");
  const [mobileMenu, setMobileMenu] = useState(false);
  const [showDonationForm, setShowDonationForm] = useState(false);
  const [search, setSearch] = useState("");

  // Donation records are loaded from DynamoDB through API Gateway.
  const [donations, setDonations] = useState([]);
  const [loadingDonations, setLoadingDonations] = useState(true);
  const [savingDonation, setSavingDonation] = useState(false);
  const [donationsError, setDonationsError] = useState("");

  const [shelterRequests, setShelterRequests] = useState([]);
  const [loadingShelters, setLoadingShelters] = useState(true);
  const [savingShelter, setSavingShelter] = useState(false);
  const [sheltersError, setSheltersError] = useState("");
  const [apiError, setApiError] = useState("");
  const [shelterFormError, setShelterFormError] = useState("");
  const [showShelterForm, setShowShelterForm] = useState(false);

  const [formData, setFormData] = useState({
    item: "Winter Blankets",
    donor: "",
    quantity: "",
    location: "",
  });

  const [shelterFormData, setShelterFormData] = useState({
    shelter: "",
    location: "",
    item: "Winter Blankets",
    quantity: "",
    priority: "Normal",
  });

  useEffect(() => {
    let isMounted = true;

    async function loadDonations() {
      if (!API_BASE_URL) {
        if (isMounted) {
          setDonationsError(
            "AWS API URL is missing. Add VITE_API_BASE_URL to .env and restart Vite."
          );
          setLoadingDonations(false);
        }
        return;
      }

      try {
        const response = await fetch(`${API_BASE_URL}/donations`);
        const result = await readApiResponse(response);
        const records = Array.isArray(result.donations)
          ? result.donations
          : [];

        if (isMounted) {
          setDonations(records);
          setDonationsError("");
        }
      } catch (error) {
        if (isMounted) {
          setDonationsError(error.message || "Unable to load donations from AWS.");
        }
      } finally {
        if (isMounted) setLoadingDonations(false);
      }
    }

    async function loadShelterRequests() {
      if (!API_BASE_URL) {
        if (isMounted) {
          setSheltersError("AWS API URL is not configured.");
          setLoadingShelters(false);
        }
        return;
      }

      try {
        const response = await fetch(`${API_BASE_URL}/shelters`);
        const result = await readApiResponse(response);
        const records = Array.isArray(result.shelterRequests)
          ? result.shelterRequests
          : [];

        if (isMounted) {
          setShelterRequests(records);
          setSheltersError("");
        }
      } catch (error) {
        if (isMounted) {
          setSheltersError(error.message || "Unable to load shelter requests from AWS.");
        }
      } finally {
        if (isMounted) setLoadingShelters(false);
      }
    }

    loadDonations();
    loadShelterRequests();

    return () => {
      isMounted = false;
    };
  }, []);

  const availableItems = donations
    .filter((donation) => donation.status === "Available")
    .reduce((total, donation) => total + Number(donation.quantity || 0), 0);

  const activeShelterRequests = shelterRequests.filter(
    (request) => request.status === "Open" || request.status === "Partially Fulfilled"
  );

  const priorityRank = { Critical: 0, High: 1, Medium: 2, Normal: 3 };
  const sortedShelterRequests = [...shelterRequests].sort(
    (a, b) => (priorityRank[a.priority] ?? 4) - (priorityRank[b.priority] ?? 4)
  );

  const filteredDonations = useMemo(() => {
    const query = search.trim().toLowerCase();

    if (!query) return donations;

    return donations.filter((donation) =>
      `${donation.item || ""} ${donation.donor || ""} ${donation.location || ""}`
        .toLowerCase()
        .includes(query)
    );
  }, [donations, search]);

  const handleAddDonation = async (event) => {
    event.preventDefault();

    const quantity = Number(formData.quantity);
    const item = formData.item.trim();
    const donor = formData.donor.trim();
    const location = formData.location.trim();

    if (!API_BASE_URL) {
      setApiError("AWS API URL is not configured. Check your .env file.");
      return;
    }

    if (!item || !donor || !location || !Number.isFinite(quantity) || quantity <= 0) {
      setApiError("Please enter a valid item, donor, quantity and location.");
      return;
    }

    setSavingDonation(true);
    setApiError("");

    try {
      const response = await fetch(`${API_BASE_URL}/donations`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ item, donor, quantity, location }),
      });

      const result = await readApiResponse(response);

      if (!result.donation) {
        throw new Error("The API did not return the saved donation record.");
      }

      setDonations((previous) => [
        result.donation,
        ...previous.filter((record) => record.id !== result.donation.id),
      ]);

      setFormData({
        item: "Winter Blankets",
        donor: "",
        quantity: "",
        location: "",
      });
      setShowDonationForm(false);
    } catch (error) {
      setApiError(error.message || "Unable to save the donation. Please try again.");
    } finally {
      setSavingDonation(false);
    }
  };

  const handleCreateShelterRequest = async (event) => {
    event.preventDefault();

    const shelter = shelterFormData.shelter.trim();
    const location = shelterFormData.location.trim();
    const item = shelterFormData.item.trim();
    const quantity = Number(shelterFormData.quantity);
    const priority = shelterFormData.priority;

    if (!API_BASE_URL) {
      setShelterFormError("AWS API URL is not configured. Check your .env file.");
      return;
    }

    if (
      !shelter ||
      !location ||
      !item ||
      !Number.isSafeInteger(quantity) ||
      quantity <= 0
    ) {
      setShelterFormError("Please enter a shelter, location, item and valid whole-number quantity.");
      return;
    }

    setSavingShelter(true);
    setShelterFormError("");
    setSheltersError("");

    try {
      const response = await fetch(`${API_BASE_URL}/shelters`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ shelter, location, item, quantity, priority }),
      });

      const result = await readApiResponse(response);

      if (!result.shelterRequest) {
        throw new Error("The API did not return the saved shelter request.");
      }

      setShelterRequests((previous) => [
        result.shelterRequest,
        ...previous.filter((record) => record.id !== result.shelterRequest.id),
      ]);

      setShelterFormData({
        shelter: "",
        location: "",
        item: "Winter Blankets",
        quantity: "",
        priority: "Normal",
      });
      setShowShelterForm(false);
    } catch (error) {
      setShelterFormError(
        error.message || "Unable to create the shelter request. Please try again."
      );
    } finally {
      setSavingShelter(false);
    }
  };

  const changePage = (page) => {
    setActiveTab(page);
    setMobileMenu(false);
    setSearch("");
  };

  const currentTitle = titles[activeTab];

  return (
    <div className="app-shell">
      {mobileMenu && (
        <div
          className="mobile-backdrop"
          onClick={() => setMobileMenu(false)}
          aria-hidden="true"
        />
      )}

      <aside className={`sidebar ${mobileMenu ? "sidebar-open" : ""}`}>
        <div className="brand">
          <div className="brand-icon">
            <Snowflake size={25} />
          </div>
          <div>
            <h2>WarmRoute</h2>
            <span>WINTER RELIEF NETWORK</span>
          </div>
          <button
            className="close-menu"
            onClick={() => setMobileMenu(false)}
            aria-label="Close navigation"
          >
            <X size={19} />
          </button>
        </div>

        <div className="sidebar-section-label">WORKSPACE</div>

        <nav className="navigation" aria-label="Main navigation">
          {navigation.map((item) => {
            const Icon = item.icon;

            return (
              <button
                key={item.id}
                className={`nav-item ${activeTab === item.id ? "active" : ""}`}
                onClick={() => changePage(item.id)}
              >
                <Icon size={19} strokeWidth={1.8} />
                <span>{item.label}</span>
                {item.id === "shelters" && (
                  <span className="nav-count">{shelterRequests.length}</span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="sidebar-spacer" />

        <div className="sidebar-help">
          <div className="help-icon"><HandHeart size={22} /></div>
          <h4>Every donation matters.</h4>
          <p>Small acts of kindness can make a warmer winter.</p>
        </div>

        <button
          className="nav-item settings-button"
          onClick={() => window.alert("Settings module will be added in a later step.")}
        >
          <Settings size={19} />
          <span>Settings</span>
        </button>

        <div className="sidebar-profile">
          <div className="profile-avatar">WR</div>
          <div className="profile-details">
            <strong>Relief Team</strong>
            <span>Community Admin</span>
          </div>
          <span className="online-dot" />
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <button
            className="mobile-menu-button"
            onClick={() => setMobileMenu(true)}
            aria-label="Open navigation"
          >
            <Menu size={22} />
          </button>

          <div className="breadcrumb">
            <span>Workspace</span>
            <ChevronRight size={15} />
            <strong>{navigation.find((item) => item.id === activeTab)?.label}</strong>
          </div>

          <div className="topbar-actions">
            <div className="search-box">
              <Search size={17} />
              <input
                placeholder="Search donations..."
                aria-label="Search donations"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
              <span>⌘ K</span>
            </div>

            <button className="notification-button" title="Notifications" aria-label="Notifications">
              <Bell size={19} />
              <span />
            </button>

            <div className="topbar-avatar">RT</div>
          </div>
        </header>

        <div className="content-wrapper">
          <div className="page-heading">
            <div>
              <div className="eyebrow">WINTER RELIEF OPERATIONS</div>
              <h1>{currentTitle.title}</h1>
              <p>{currentTitle.description}</p>
            </div>

            {(activeTab === "overview" || activeTab === "donations") && (
              <button
                className="primary-button"
                onClick={() => {
                  setApiError("");
                  setShowDonationForm(true);
                }}
              >
                <Plus size={18} />
                Add Donation
              </button>
            )}

            {activeTab === "shelters" && (
              <button
                className="primary-button"
                onClick={() => {
                  setShelterFormError("");
                  setShowShelterForm(true);
                }}
              >
                <Plus size={18} />
                New Shelter Request
              </button>
            )}
          </div>

          <div className="demo-notice" role="status" aria-live="polite">
            <Sparkles size={16} />
            <span>
              {donationsError || sheltersError
                ? `AWS connection issue: ${[donationsError, sheltersError].filter(Boolean).join(" | ")}`
                : loadingDonations || loadingShelters
                  ? "Connecting to WarmRoute AWS database..."
                  : "Donations and shelter requirements are connected to AWS DynamoDB. Delivery records remain preview data."}
            </span>
          </div>

          {activeTab === "overview" && (
            <>
              <section className="stats-grid">
                <div className="stat-card">
                  <div className="stat-top">
                    <span>Total Donations</span>
                    <div className="stat-icon green"><Package size={19} /></div>
                  </div>
                  <h2>{loadingDonations ? "—" : donations.length}</h2>
                  <small>Registered donations in AWS</small>
                </div>

                <div className="stat-card">
                  <div className="stat-top">
                    <span>Available Items</span>
                    <div className="stat-icon blue"><PackageCheck size={19} /></div>
                  </div>
                  <h2>{loadingDonations ? "—" : availableItems}</h2>
                  <small>Items ready for allocation</small>
                </div>

                <div className="stat-card">
                  <div className="stat-top">
                    <span>Active Requests</span>
                    <div className="stat-icon orange"><ClipboardList size={19} /></div>
                  </div>
                  <h2>{loadingShelters ? "—" : activeShelterRequests.length}</h2>
                  <small>Open shelter requests in AWS</small>
                </div>

                <div className="stat-card">
                  <div className="stat-top">
                    <span>Successful Deliveries</span>
                    <div className="stat-icon purple"><Truck size={19} /></div>
                  </div>
                  <h2>{deliveries.filter((delivery) => delivery.status === "Delivered").length}</h2>
                  <small>Preview delivery records</small>
                </div>
              </section>

              <section className="welcome-banner">
                <div className="banner-content">
                  <span className="banner-label">TOGETHER, WE CAN MAKE A DIFFERENCE</span>
                  <h2>A warmer winter starts<br />with a little kindness.</h2>
                  <p>Connect resources, coordinate volunteers and bring warmth to communities that need it most.</p>
                  <button className="banner-button" onClick={() => changePage("donations")}>
                    Explore Donations <ArrowUpRight size={17} />
                  </button>
                </div>
                <div className="banner-decoration">
                  <div className="banner-circle">
                    <Snowflake size={90} strokeWidth={1} />
                  </div>
                  <div className="banner-leaf">❄</div>
                </div>
              </section>

              <section className="dashboard-grid">
                <div className="panel requests-panel">
                  <div className="panel-header">
                    <div>
                      <h3>Urgent Shelter Needs</h3>
                      <p>Live requests prioritised by urgency</p>
                    </div>
                    <button className="text-button" onClick={() => changePage("shelters")}>
                      View all <ChevronRight size={16} />
                    </button>
                  </div>

                  <div className="request-list">
                    {loadingShelters ? (
                      <p className="empty-state">Loading shelter requests from AWS...</p>
                    ) : sheltersError ? (
                      <p className="empty-state">Shelter requests could not be loaded.</p>
                    ) : sortedShelterRequests.length === 0 ? (
                      <p className="empty-state">No shelter requests have been registered yet.</p>
                    ) : (
                      sortedShelterRequests.slice(0, 3).map((request) => {
                        const progress = request.quantity > 0
                          ? Math.min(100, (Number(request.fulfilled || 0) / Number(request.quantity)) * 100)
                          : 0;

                        return (
                          <div className="request-row" key={request.id}>
                            <div className="request-icon"><HeartHandshake size={19} /></div>
                            <div className="request-info">
                              <strong>{request.shelter}</strong>
                              <span>{request.item} · {request.quantity} needed</span>
                              <div className="progress-track">
                                <div className="progress-fill" style={{ width: `${progress}%` }} />
                              </div>
                            </div>
                            <span className={`priority priority-${(request.priority || "normal").toLowerCase()}`}>
                              {request.priority}
                            </span>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>

                <div className="panel activity-panel">
                  <div className="panel-header">
                    <div>
                      <h3>Delivery Overview</h3>
                      <p>Preview delivery activity</p>
                    </div>
                    <div className="activity-icon"><Truck size={20} /></div>
                  </div>

                  <div className="delivery-summary">
                    <div className="delivery-number">
                      {deliveries.filter((delivery) => delivery.status === "Delivered").length}
                      <span> completed</span>
                    </div>
                    <div className="delivery-bar">
                      <div
                        style={{
                          width: `${deliveries.length
                            ? (deliveries.filter((delivery) => delivery.status === "Delivered").length / deliveries.length) * 100
                            : 0}%`,
                        }}
                      />
                    </div>
                    <div className="delivery-legend">
                      <span><i className="dot green-dot" /> Delivered</span>
                      <span><i className="dot orange-dot" /> In progress</span>
                    </div>
                  </div>

                  <button className="outline-button full-button" onClick={() => changePage("deliveries")}>
                    Track Deliveries <ArrowUpRight size={16} />
                  </button>
                </div>
              </section>

              <section className="panel donation-panel">
                <div className="panel-header">
                  <div>
                    <h3>Recent Donations</h3>
                    <p>Latest contributions loaded from AWS</p>
                  </div>
                  <button className="text-button" onClick={() => changePage("donations")}>
                    View inventory <ChevronRight size={16} />
                  </button>
                </div>
                {loadingDonations ? (
                  <p className="empty-state">Loading donations from AWS...</p>
                ) : donationsError ? (
                  <p className="empty-state">Donations could not be loaded.</p>
                ) : donations.length === 0 ? (
                  <p className="empty-state">No donations have been registered yet.</p>
                ) : (
                  <DonationTable donations={donations.slice(0, 4)} />
                )}
              </section>
            </>
          )}

          {activeTab === "donations" && (
            <section className="panel page-panel">
              <div className="panel-header">
                <div>
                  <h3>All Donations</h3>
                  <p>{loadingDonations ? "Loading records..." : `${donations.length} registered contributions in AWS`}</p>
                </div>
                <button className="filter-button" onClick={() => setSearch("")}>
                  <Search size={16} /> Clear Search
                </button>
              </div>
              {loadingDonations ? (
                <p className="empty-state">Loading donations from AWS...</p>
              ) : donationsError ? (
                <p className="empty-state" role="alert">{donationsError}</p>
              ) : filteredDonations.length === 0 ? (
                <p className="empty-state">
                  {search ? "No matching donations found." : "No donations have been registered yet."}
                </p>
              ) : (
                <DonationTable donations={filteredDonations} />
              )}
            </section>
          )}

          {activeTab === "shelters" && (
            <section className="panel page-panel">
              <div className="panel-header">
                <div>
                  <h3>Registered Shelter Requirements</h3>
                  <p>
                    {loadingShelters
                      ? "Loading shelter requests..."
                      : `${shelterRequests.length} requests stored in AWS DynamoDB`}
                  </p>
                </div>
                <span className="live-indicator"><i /> AWS DynamoDB</span>
              </div>

              {loadingShelters ? (
                <p className="empty-state">Loading shelter requirements from AWS...</p>
              ) : sheltersError ? (
                <p className="empty-state" role="alert">{sheltersError}</p>
              ) : shelterRequests.length === 0 ? (
                <p className="empty-state">No shelter requirements yet. Select New Shelter Request to add the first one.</p>
              ) : (
                <div className="shelter-grid">
                  {sortedShelterRequests.map((request) => {
                    const progress = request.quantity > 0
                      ? Math.min(100, Math.round((Number(request.fulfilled || 0) / Number(request.quantity)) * 100))
                      : 0;

                    return (
                      <div className="panel shelter-card" key={request.id}>
                        <div className="shelter-card-top">
                          <div className="request-icon"><HeartHandshake size={21} /></div>
                          <span className={`priority priority-${(request.priority || "normal").toLowerCase()}`}>
                            {request.priority} Priority
                          </span>
                        </div>
                        <h3>{request.shelter}</h3>
                        <p className="location-text"><MapPin size={15} /> {request.location}</p>
                        <div className="shelter-item">
                          <span>Required item</span><strong>{request.item}</strong>
                        </div>
                        <div className="shelter-item">
                          <span>Quantity required</span><strong>{request.quantity} units</strong>
                        </div>
                        <div className="progress-label">
                          <span>Fulfilment progress</span>
                          <strong>{progress}%</strong>
                        </div>
                        <div className="progress-track">
                          <div className="progress-fill" style={{ width: `${progress}%` }} />
                        </div>
                        <div className="shelter-footer">
                          <span>{request.fulfilled} of {request.quantity} fulfilled · {request.status}</span>
                          <ChevronRight size={17} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          )}

          {activeTab === "deliveries" && (
            <section className="panel page-panel">
              <div className="panel-header">
                <div>
                  <h3>Delivery Tracker</h3>
                  <p>Preview volunteer assignments – AWS integration pending</p>
                </div>
                <span className="live-indicator"><i /> Preview data</span>
              </div>
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>DELIVERY ID</th>
                      <th>ITEM</th>
                      <th>VOLUNTEER</th>
                      <th>DESTINATION</th>
                      <th>STATUS</th>
                    </tr>
                  </thead>
                  <tbody>
                    {deliveries.map((delivery) => (
                      <tr key={delivery.id}>
                        <td className="id-cell">{delivery.id}</td>
                        <td>{delivery.item}</td>
                        <td>{delivery.volunteer}</td>
                        <td>{delivery.shelter}</td>
                        <td><StatusBadge status={delivery.status} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {activeTab === "impact" && (
            <>
              <div className="impact-intro panel">
                <div className="impact-heart"><HeartHandshake size={35} /></div>
                <div>
                  <h2>Every contribution creates a warmer tomorrow.</h2>
                  <p>Our community is working together to make winter safer and more comfortable.</p>
                </div>
              </div>
              <div className="stats-grid impact-stats">
                <div className="stat-card">
                  <span>Items Registered</span>
                  <h2>{loadingDonations ? "—" : donations.reduce((sum, donation) => sum + Number(donation.quantity || 0), 0)}</h2>
                  <small>From AWS donation records</small>
                </div>
                <div className="stat-card">
                  <span>Partner Shelters</span>
                  <h2>{loadingShelters ? "—" : new Set(shelterRequests.map((request) => request.shelter)).size}</h2>
                  <small>Organisations with requests in AWS</small>
                </div>
                <div className="stat-card">
                  <span>Active Volunteers</span>
                  <h2>—</h2>
                  <small>Volunteer integration pending</small>
                </div>
                <div className="stat-card">
                  <span>Deliveries Completed</span>
                  <h2>{deliveries.filter((delivery) => delivery.status === "Delivered").length}</h2>
                  <small>Preview delivery records</small>
                </div>
              </div>
            </>
          )}

          <footer className="footer">
            <span>© 2026 WarmRoute · Winter Relief Coordination Platform</span>
            <span>Built with <HeartHandshake size={14} /> for a warmer tomorrow.</span>
          </footer>
        </div>
      </main>

      {showDonationForm && (
        <div className="modal-backdrop" onClick={() => !savingDonation && setShowDonationForm(false)}>
          <div className="donation-modal" onClick={(event) => event.stopPropagation()}>
            <div className="modal-header">
              <div>
                <span className="eyebrow">COMMUNITY CONTRIBUTION</span>
                <h2>Add a Donation</h2>
                <p>Register winter essentials in the shared AWS inventory.</p>
              </div>
              <button
                className="close-modal"
                onClick={() => !savingDonation && setShowDonationForm(false)}
                disabled={savingDonation}
                aria-label="Close donation form"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleAddDonation}>
              <label htmlFor="donation-item">Donation item</label>
              <select
                id="donation-item"
                name="item"
                value={formData.item}
                onChange={(event) => setFormData({ ...formData, item: event.target.value })}
                disabled={savingDonation}
              >
                <option>Winter Blankets</option>
                <option>Woollen Jackets</option>
                <option>Winter Sweaters</option>
                <option>Thermal Clothing</option>
                <option>Winter Caps</option>
              </select>

              <label htmlFor="donation-donor">Donor name</label>
              <input
                id="donation-donor"
                name="donor"
                placeholder="Enter donor or organisation name"
                value={formData.donor}
                onChange={(event) => setFormData({ ...formData, donor: event.target.value })}
                required
                disabled={savingDonation}
              />

              <label htmlFor="donation-quantity">Quantity (units)</label>
              <input
                id="donation-quantity"
                type="number"
                name="quantity"
                min="1"
                step="1"
                placeholder="Enter quantity"
                value={formData.quantity}
                onChange={(event) => setFormData({ ...formData, quantity: event.target.value })}
                required
                disabled={savingDonation}
              />

              <label htmlFor="donation-location">Collection location</label>
              <input
                id="donation-location"
                name="location"
                placeholder="City or collection centre"
                value={formData.location}
                onChange={(event) => setFormData({ ...formData, location: event.target.value })}
                required
                disabled={savingDonation}
              />

              {apiError && (
                <p className="form-error" role="alert">{apiError}</p>
              )}

              <div className="modal-actions">
                <button
                  type="button"
                  className="cancel-button"
                  onClick={() => setShowDonationForm(false)}
                  disabled={savingDonation}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="primary-button"
                  disabled={savingDonation}
                >
                  <Plus size={17} />
                  {savingDonation ? "Saving..." : "Save Donation"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showShelterForm && (
        <div
          className="modal-backdrop"
          onClick={() => !savingShelter && setShowShelterForm(false)}
        >
          <div className="donation-modal" onClick={(event) => event.stopPropagation()}>
            <div className="modal-header">
              <div>
                <span className="eyebrow">COMMUNITY REQUIREMENT</span>
                <h2>Create Shelter Request</h2>
                <p>Register winter essentials required by a shelter.</p>
              </div>
              <button
                className="close-modal"
                onClick={() => !savingShelter && setShowShelterForm(false)}
                disabled={savingShelter}
                aria-label="Close shelter request form"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleCreateShelterRequest}>
              <label htmlFor="shelter-name">Shelter or organisation name</label>
              <input
                id="shelter-name"
                name="shelter"
                placeholder="Enter shelter name"
                value={shelterFormData.shelter}
                onChange={(event) => setShelterFormData({ ...shelterFormData, shelter: event.target.value })}
                required
                disabled={savingShelter}
              />

              <label htmlFor="shelter-location">Shelter location</label>
              <input
                id="shelter-location"
                name="location"
                placeholder="City or area"
                value={shelterFormData.location}
                onChange={(event) => setShelterFormData({ ...shelterFormData, location: event.target.value })}
                required
                disabled={savingShelter}
              />

              <label htmlFor="shelter-item">Required winter essential</label>
              <select
                id="shelter-item"
                name="item"
                value={shelterFormData.item}
                onChange={(event) => setShelterFormData({ ...shelterFormData, item: event.target.value })}
                disabled={savingShelter}
              >
                <option>Winter Blankets</option>
                <option>Woollen Jackets</option>
                <option>Winter Sweaters</option>
                <option>Thermal Clothing</option>
                <option>Winter Caps</option>
              </select>

              <label htmlFor="shelter-quantity">Quantity required (units)</label>
              <input
                id="shelter-quantity"
                type="number"
                name="quantity"
                min="1"
                step="1"
                placeholder="Enter quantity required"
                value={shelterFormData.quantity}
                onChange={(event) => setShelterFormData({ ...shelterFormData, quantity: event.target.value })}
                required
                disabled={savingShelter}
              />

              <label htmlFor="shelter-priority">Urgency level</label>
              <select
                id="shelter-priority"
                name="priority"
                value={shelterFormData.priority}
                onChange={(event) => setShelterFormData({ ...shelterFormData, priority: event.target.value })}
                disabled={savingShelter}
              >
                <option value="Critical">Critical</option>
                <option value="High">High</option>
                <option value="Medium">Medium</option>
                <option value="Normal">Normal</option>
              </select>

              {shelterFormError && (
                <p className="form-error" role="alert">{shelterFormError}</p>
              )}

              <div className="modal-actions">
                <button
                  type="button"
                  className="cancel-button"
                  onClick={() => setShowShelterForm(false)}
                  disabled={savingShelter}
                >
                  Cancel
                </button>
                <button type="submit" className="primary-button" disabled={savingShelter}>
                  <Plus size={17} />
                  {savingShelter ? "Saving Request..." : "Save Shelter Request"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

function StatusBadge({ status }) {
  const className = status.toLowerCase().replace(/\s+/g, "-");
  return <span className={`status-badge status-${className}`}>{status}</span>;
}

function DonationTable({ donations }) {
  return (
    <div className="table-scroll">
      <table>
        <thead>
          <tr>
            <th>DONATION ITEM</th>
            <th>DONOR</th>
            <th>QUANTITY</th>
            <th>LOCATION</th>
            <th>STATUS</th>
          </tr>
        </thead>
        <tbody>
          {donations.map((donation) => (
            <tr key={donation.id}>
              <td className="item-cell">
                <div className="table-icon"><Package size={17} /></div>
                <strong>{donation.item}</strong>
              </td>
              <td>{donation.donor}</td>
              <td>{donation.quantity} units</td>
              <td>
                <span className="location-text">
                  <MapPin size={14} /> {donation.location}
                </span>
              </td>
              <td><StatusBadge status={donation.status || "Available"} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default App;
