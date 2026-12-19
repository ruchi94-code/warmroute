
import { useMemo, useState } from "react";
import {
  Snowflake, LayoutDashboard, Package, HeartHandshake,
  ClipboardList, Truck, BarChart3, Users, Settings,
  Search, Bell, Plus, ArrowUpRight, MapPin, Clock,
  CheckCircle2, AlertTriangle, ChevronRight, Menu, X,
  Sparkles, PackageCheck, HandHeart
} from "lucide-react";
import "./App.css";

const navigation = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "donations", label: "Donations", icon: Package },
  { id: "shelters", label: "Shelter Needs", icon: HeartHandshake },
  { id: "deliveries", label: "Deliveries", icon: Truck },
  { id: "impact", label: "Impact Reports", icon: BarChart3 },
];

const initialDonations = [
  {
    id: 1,
    item: "Winter Blankets",
    donor: "Community Care Foundation",
    quantity: 30,
    location: "Pune, Maharashtra",
    status: "Available",
  },
  {
    id: 2,
    item: "Woollen Jackets",
    donor: "Anonymous Donor",
    quantity: 15,
    location: "Pimpri-Chinchwad",
    status: "Available",
  },
  {
    id: 3,
    item: "Winter Sweaters",
    donor: "Helping Hands NGO",
    quantity: 12,
    location: "Wakad, Pune",
    status: "Matched",
  },
  {
    id: 4,
    item: "Thermal Clothing",
    donor: "Local Community Group",
    quantity: 20,
    location: "Baner, Pune",
    status: "Available",
  },
];

const shelterRequests = [
  {
    id: 1,
    shelter: "Hope Shelter",
    location: "Pimpri, Pune",
    item: "Winter Blankets",
    quantity: 25,
    priority: "Critical",
    fulfilled: 5,
  },
  {
    id: 2,
    shelter: "Helping Hands Centre",
    location: "Wakad, Pune",
    item: "Woollen Jackets",
    quantity: 40,
    priority: "High",
    fulfilled: 10,
  },
  {
    id: 3,
    shelter: "Community Care Home",
    location: "Baner, Pune",
    item: "Winter Sweaters",
    quantity: 20,
    priority: "Medium",
    fulfilled: 12,
  },
];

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

function App() {
  const [activeTab, setActiveTab] = useState("overview");
  const [mobileMenu, setMobileMenu] = useState(false);
  const [showDonationForm, setShowDonationForm] = useState(false);
  const [search, setSearch] = useState("");
  const [donations, setDonations] = useState(initialDonations);

  const [formData, setFormData] = useState({
    item: "Winter Blankets",
    donor: "",
    quantity: "",
    location: "",
  });

  const availableItems = donations
    .filter((donation) => donation.status === "Available")
    .reduce((total, donation) => total + donation.quantity, 0);

  const filteredDonations = useMemo(() => {
    const query = search.toLowerCase();

    return donations.filter((donation) =>
      `${donation.item} ${donation.donor} ${donation.location}`
        .toLowerCase()
        .includes(query)
    );
  }, [donations, search]);

  const handleAddDonation = (event) => {
    event.preventDefault();

    if (!formData.donor.trim() || !formData.location.trim() ||
        Number(formData.quantity) <= 0) {
      return;
    }

    const newDonation = {
      id: Date.now(),
      ...formData,
      quantity: Number(formData.quantity),
      status: "Available",
    };

    setDonations((previous) => [newDonation, ...previous]);

    setFormData({
      item: "Winter Blankets",
      donor: "",
      quantity: "",
      location: "",
    });

    setShowDonationForm(false);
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
        <div className="mobile-backdrop" onClick={() => setMobileMenu(false)} />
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
          <button className="close-menu" onClick={() => setMobileMenu(false)}>
            <X size={19} />
          </button>
        </div>

        <div className="sidebar-section-label">WORKSPACE</div>

        <nav className="navigation">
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
                  <span className="nav-count">3</span>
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

        <button className="nav-item settings-button"
          onClick={() => alert("Settings module will be added in a later step.")}>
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
          <button className="mobile-menu-button" onClick={() => setMobileMenu(true)}>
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
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              <span>⌘ K</span>
            </div>

            <button className="notification-button" title="Notifications">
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

            <button
              className="primary-button"
              onClick={() => setShowDonationForm(true)}
            >
              <Plus size={18} />
              Add Donation
            </button>
          </div>

          <div className="demo-notice">
            <Sparkles size={16} />
            <span>Welcome to WarmRoute. You're viewing the initial demo workspace with sample data.</span>
          </div>

          {activeTab === "overview" && (
            <>
              <section className="stats-grid">
                <div className="stat-card">
                  <div className="stat-top">
                    <span>Total Donations</span>
                    <div className="stat-icon green"><Package size={19} /></div>
                  </div>
                  <h2>{donations.length}</h2>
                  <small>Registered donations</small>
                </div>

                <div className="stat-card">
                  <div className="stat-top">
                    <span>Available Items</span>
                    <div className="stat-icon blue"><PackageCheck size={19} /></div>
                  </div>
                  <h2>{availableItems}</h2>
                  <small>Items ready for allocation</small>
                </div>

                <div className="stat-card">
                  <div className="stat-top">
                    <span>Active Requests</span>
                    <div className="stat-icon orange"><ClipboardList size={19} /></div>
                  </div>
                  <h2>12</h2>
                  <small>From partner shelters</small>
                </div>

                <div className="stat-card">
                  <div className="stat-top">
                    <span>Successful Deliveries</span>
                    <div className="stat-icon purple"><Truck size={19} /></div>
                  </div>
                  <h2>08</h2>
                  <small>Completed deliveries</small>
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
                      <p>Requests that need immediate attention</p>
                    </div>
                    <button className="text-button" onClick={() => changePage("shelters")}>
                      View all <ChevronRight size={16} />
                    </button>
                  </div>

                  <div className="request-list">
                    {shelterRequests.slice(0, 3).map((request) => (
                      <div className="request-row" key={request.id}>
                        <div className="request-icon"><HeartHandshake size={19} /></div>
                        <div className="request-info">
                          <strong>{request.shelter}</strong>
                          <span>{request.item} · {request.quantity} needed</span>
                          <div className="progress-track">
                            <div
                              className="progress-fill"
                              style={{ width: `${(request.fulfilled / request.quantity) * 100}%` }}
                            />
                          </div>
                        </div>
                        <span className={`priority priority-${request.priority.toLowerCase()}`}>
                          {request.priority}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="panel activity-panel">
                  <div className="panel-header">
                    <div>
                      <h3>Delivery Overview</h3>
                      <p>Current delivery activity</p>
                    </div>
                    <div className="activity-icon"><Truck size={20} /></div>
                  </div>

                  <div className="delivery-summary">
                    <div className="delivery-number">08 <span>completed</span></div>
                    <div className="delivery-bar">
                      <div style={{ width: "70%" }} />
                    </div>
                    <div className="delivery-legend">
                      <span><i className="dot green-dot" /> Delivered</span>
                      <span><i className="dot orange-dot" /> In progress</span>
                    </div>
                  </div>

                  <button className="outline-button full-button"
                    onClick={() => changePage("deliveries")}>
                    Track Deliveries <ArrowUpRight size={16} />
                  </button>
                </div>
              </section>

              <section className="panel donation-panel">
                <div className="panel-header">
                  <div>
                    <h3>Recent Donations</h3>
                    <p>Latest contributions from our community</p>
                  </div>
                  <button className="text-button" onClick={() => changePage("donations")}>
                    View inventory <ChevronRight size={16} />
                  </button>
                </div>
                <DonationTable donations={donations.slice(0, 4)} />
              </section>
            </>
          )}

          {activeTab === "donations" && (
            <section className="panel page-panel">
              <div className="panel-header">
                <div>
                  <h3>All Donations</h3>
                  <p>{donations.length} registered contributions in the inventory</p>
                </div>
                <button className="filter-button" onClick={() => setSearch("")}>
                  <Search size={16} /> Clear Search
                </button>
              </div>
              <DonationTable donations={filteredDonations} />
              {filteredDonations.length === 0 && (
                <p className="empty-state">No matching donations found.</p>
              )}
            </section>
          )}

          {activeTab === "shelters" && (
            <section className="shelter-grid">
              {shelterRequests.map((request) => (
                <div className="panel shelter-card" key={request.id}>
                  <div className="shelter-card-top">
                    <div className="request-icon"><HeartHandshake size={21} /></div>
                    <span className={`priority priority-${request.priority.toLowerCase()}`}>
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
                    <strong>{Math.round(request.fulfilled / request.quantity * 100)}%</strong>
                  </div>
                  <div className="progress-track">
                    <div className="progress-fill" style={{width: `${request.fulfilled / request.quantity * 100}%`}} />
                  </div>
                  <div className="shelter-footer">
                    <span>{request.fulfilled} of {request.quantity} fulfilled</span>
                    <ChevronRight size={17} />
                  </div>
                </div>
              ))}
            </section>
          )}

          {activeTab === "deliveries" && (
            <section className="panel page-panel">
              <div className="panel-header">
                <div>
                  <h3>Delivery Tracker</h3>
                  <p>Monitor current volunteer assignments</p>
                </div>
                <span className="live-indicator"><i /> Demo tracker</span>
              </div>
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr><th>DELIVERY ID</th><th>ITEM</th><th>VOLUNTEER</th><th>DESTINATION</th><th>STATUS</th></tr>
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
                <div className="stat-card"><span>Items Distributed</span><h2>124</h2><small>Sample impact data</small></div>
                <div className="stat-card"><span>Partner Shelters</span><h2>08</h2><small>Community organisations</small></div>
                <div className="stat-card"><span>Active Volunteers</span><h2>24</h2><small>People making a difference</small></div>
                <div className="stat-card"><span>Deliveries Completed</span><h2>08</h2><small>Successfully fulfilled</small></div>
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
        <div className="modal-backdrop" onClick={() => setShowDonationForm(false)}>
          <div className="donation-modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <span className="eyebrow">COMMUNITY CONTRIBUTION</span>
                <h2>Add a Donation</h2>
                <p>Register winter essentials for distribution.</p>
              </div>
              <button className="close-modal" onClick={() => setShowDonationForm(false)}>
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleAddDonation}>
              <label>Donation item</label>
              <select
                name="item"
                value={formData.item}
                onChange={(e) => setFormData({...formData, item: e.target.value})}
              >
                <option>Winter Blankets</option>
                <option>Woollen Jackets</option>
                <option>Winter Sweaters</option>
                <option>Thermal Clothing</option>
                <option>Winter Caps</option>
              </select>

              <label>Donor name</label>
              <input
                name="donor"
                placeholder="Enter donor or organisation name"
                value={formData.donor}
                onChange={(e) => setFormData({...formData, donor: e.target.value})}
                required
              />

              <label>Quantity (units)</label>
              <input
                type="number"
                name="quantity"
                min="1"
                placeholder="Enter quantity"
                value={formData.quantity}
                onChange={(e) => setFormData({...formData, quantity: e.target.value})}
                required
              />

              <label>Collection location</label>
              <input
                name="location"
                placeholder="City or collection centre"
                value={formData.location}
                onChange={(e) => setFormData({...formData, location: e.target.value})}
                required
              />

              <div className="modal-actions">
                <button type="button" className="cancel-button" onClick={() => setShowDonationForm(false)}>
                  Cancel
                </button>
                <button type="submit" className="primary-button">
                  <Plus size={17} /> Save Donation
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
  const className = status.toLowerCase().replace(" ", "-");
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
              <td><span className="location-text"><MapPin size={14} /> {donation.location}</span></td>
              <td><StatusBadge status={donation.status} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default App;
