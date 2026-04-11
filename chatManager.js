import { collection, query, where, getDocs, doc, setDoc, getDoc, onSnapshot, serverTimestamp, orderBy, addDoc, updateDoc, arrayUnion, deleteDoc } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";

let activeChatId = null;
let activeChatType = null; // 'private' or 'group'
let currentUnsubscribeMessages = null;
let chatPopupActive = false;

// Shared state passed from initChatSystem
let _db, _uid, _myName;
let _connectionsList = [];
let _groupsList = [];

let _unreadCounts = {}; // chatId -> count

// For the group creation modal — track selected users
let _selectedGroupMembers = new Set();
let _allConnectionProfiles = []; // [{uid, name, photo}]

export function injectChatUI() {
  if (document.getElementById('chatPopup')) return;

  const chatHTML = `
  <!-- CHAT POPUP -->
  <div id="chatPopup" class="chat-popup">
    <div class="chat-header" id="chatPopupHeader">
      <div style="display: flex; align-items: center; gap: 10px;">
        <i class="fa-solid fa-paper-plane" style="font-size: 1.2rem;"></i>
        <span style="font-size: 1.1rem; font-weight: 700;">Messages & Groups</span>
      </div>
      <div class="chat-header-actions">
        <button onclick="window.closeChatPopup()" title="Close"><i class="fa-solid fa-xmark"></i></button>
      </div>
    </div>
    <div class="chat-body-container">
      <div class="chat-sidebar">
        <div class="chat-sidebar-header">
           <span>Conversations</span>
           <button title="Create New Group" id="createGroupBtn" onclick="window.showCreateGroupModal()" style="border:none; background: var(--primary-gradient); color:white; cursor:pointer; width:26px; height:26px; border-radius:50%; display:flex; align-items:center; justify-content:center; font-size:0.9rem; box-shadow: 0 2px 8px rgba(102,126,234,0.4);">
             <i class="fa-solid fa-plus"></i>
           </button>
        </div>
        <div id="chatSidebarList" style="flex: 1; overflow-y: auto;">
          <div style="padding: 20px; text-align: center; color: #64748b; font-size: 0.9rem;">Loading...</div>
        </div>
      </div>
      <div class="chat-main">
        <div id="activeChatState" style="display: none; flex-direction: column; height: 100%;">
          <div style="padding: 12px 15px; border-bottom: 1px solid var(--glass-border-input); font-weight: bold; background: var(--glass-bg-section); display: flex; align-items: center; justify-content: space-between;">
             <div style="display:flex; align-items:center; gap:10px;">
               <div id="activeChatAvatar" style="width:34px; height:34px; border-radius:50%; background: var(--primary-gradient); display:flex; align-items:center; justify-content:center; color:white; font-size:0.9rem; flex-shrink:0;"></div>
               <span id="activeChatName" style="font-size:1rem; color: var(--text-main);">Chat</span>
             </div>
             <div style="display:flex; gap:6px; align-items:center;">
               <button id="unfollowChatBtn" onclick="window.unfollowChatUser()" title="Unfollow" style="display:none; border:none; background:rgba(100,116,139,0.15); color:#64748b; border-radius:8px; padding:5px 10px; cursor:pointer; font-size:0.78rem; font-weight:600; gap:5px; align-items:center; transition:all 0.2s;" onmouseover="this.style.background='rgba(239,68,68,0.12)'; this.style.color='#ef4444'" onmouseout="this.style.background='rgba(100,116,139,0.15)'; this.style.color='#64748b'">
                 <i class="fa-solid fa-user-minus"></i> Unfollow
               </button>
               <button id="leaveGroupBtn" onclick="window.leaveCurrentGroup()" style="display:none; border:none; background:#ef4444; color:white; border-radius:6px; padding:5px 12px; cursor:pointer; font-size:0.8rem; font-weight:600;">Leave Group</button>
             </div>
          </div>
          <div id="chatMessages" class="chat-messages"></div>
          <div class="chat-input-area">
            <input type="text" id="chatMessageInput" placeholder="Type a message..." autocomplete="off">
            <button id="sendChatMessageBtn" onclick="window.sendChatMessage()"><i class="fa-solid fa-paper-plane"></i></button>
          </div>
        </div>
        <div id="emptyChatState" class="empty-chat-state">
           <i class="fa-regular fa-comments" style="font-size: 3rem; margin-bottom: 15px; opacity: 0.4;"></i>
           <span style="font-size:1rem; color: var(--text-muted);">Select a conversation to start messaging</span>
        </div>
      </div>
    </div>
  </div>

  <!-- CREATE GROUP MODAL -->
  <div id="createGroupModal" style="display:none; position:fixed; inset:0; z-index:99999; background:rgba(0,0,0,0.6); backdrop-filter:blur(6px); -webkit-backdrop-filter:blur(6px); align-items:center; justify-content:center;">
    <div style="background: var(--glass-bg-dashboard); backdrop-filter:blur(20px); -webkit-backdrop-filter:blur(20px); border:1px solid var(--glass-border-solid); border-radius:20px; width:min(480px, 95vw); max-height:80vh; display:flex; flex-direction:column; box-shadow: 0 20px 60px rgba(0,0,0,0.4); overflow:hidden;">
      <!-- Modal Header -->
      <div style="padding:18px 20px; border-bottom:1px solid var(--glass-border-input); display:flex; align-items:center; justify-content:space-between;">
        <h3 style="margin:0; font-size:1.1rem; color:var(--text-main); font-weight:700;">
          <i class="fa-solid fa-users" style="color: #667eea; margin-right:8px;"></i>New Group
        </h3>
        <button onclick="window.closeGroupModal()" style="border:none; background:transparent; color:var(--text-muted); font-size:1.3rem; cursor:pointer; width:30px; height:30px; display:flex; align-items:center; justify-content:center; border-radius:50%; transition:0.2s;" onmouseover="this.style.background='rgba(255,0,0,0.1)'" onmouseout="this.style.background='transparent'">
          <i class="fa-solid fa-xmark"></i>
        </button>
      </div>

      <!-- Group Name Input -->
      <div style="padding:16px 20px; border-bottom:1px solid var(--glass-border-input);">
        <input id="groupNameInput" type="text" placeholder="Group name..." maxlength="40"
          style="width:100%; padding:12px 16px; border:1px solid var(--glass-border-input); border-radius:12px; background:var(--glass-bg-input); color:var(--text-main); font-size:1rem; outline:none; box-sizing:border-box; transition:all 0.3s;"
          onfocus="this.style.borderColor='#667eea'; this.style.boxShadow='0 0 0 3px rgba(102,126,234,0.2)'"
          onblur="this.style.borderColor=''; this.style.boxShadow=''">
      </div>

      <!-- Selected chips -->
      <div id="selectedMembersChips" style="padding:0 20px; min-height:0; transition:all 0.2s; display:flex; flex-wrap:wrap; gap:8px;"></div>

      <!-- User list -->
      <div style="padding:10px 20px 6px; font-size:0.8rem; font-weight:700; color:var(--text-muted); text-transform:uppercase; letter-spacing:0.05em;">Add People</div>
      <div id="groupUserList" style="flex:1; overflow-y:auto; padding:0 12px 12px;"></div>

      <!-- Create Button -->
      <div style="padding:16px 20px; border-top:1px solid var(--glass-border-input); background:var(--glass-bg-section);">
        <button onclick="window.confirmCreateGroup()" 
          style="width:100%; padding:13px; background: var(--primary-gradient); color:white; border:none; border-radius:12px; font-size:1rem; font-weight:700; cursor:pointer; transition:all 0.3s; box-shadow: 0 4px 15px rgba(102,126,234,0.3);"
          onmouseover="this.style.transform='translateY(-2px)'; this.style.boxShadow='0 8px 20px rgba(102,126,234,0.5)'"
          onmouseout="this.style.transform=''; this.style.boxShadow='0 4px 15px rgba(102,126,234,0.3)'">
          <i class="fa-solid fa-check" style="margin-right:8px;"></i>Create Group
        </button>
      </div>
    </div>
  </div>`;

  document.body.insertAdjacentHTML('beforeend', chatHTML);

  // Make chat popup draggable
  dragElement(document.getElementById("chatPopup"), document.getElementById("chatPopupHeader"));

  window.closeChatPopup = () => {
    document.getElementById('chatPopup').classList.remove('active');
    chatPopupActive = false;
  };

  window.toggleChatPopup = (e) => {
    if (e) e.preventDefault();
    const popup = document.getElementById('chatPopup');
    chatPopupActive = popup.classList.toggle('active');
    if (chatPopupActive && activeChatId) scrollToBottom();
  };

  window.closeGroupModal = () => {
    document.getElementById('createGroupModal').style.display = 'none';
    _selectedGroupMembers.clear();
  };

  document.getElementById('chatMessageInput').addEventListener('keypress', (e) => {
    if (e.key === 'Enter') window.sendChatMessage();
  });
}

function dragElement(elmnt, handle) {
  let pos1 = 0, pos2 = 0, pos3 = 0, pos4 = 0;
  if (handle) handle.onmousedown = dragMouseDown;

  function dragMouseDown(e) {
    if (e.target.tagName === 'BUTTON' || e.target.closest('button')) return;
    e.preventDefault();
    pos3 = e.clientX; pos4 = e.clientY;
    document.onmouseup = closeDragElement;
    document.onmousemove = elementDrag;
  }
  function elementDrag(e) {
    e.preventDefault();
    pos1 = pos3 - e.clientX; pos2 = pos4 - e.clientY;
    pos3 = e.clientX; pos4 = e.clientY;
    elmnt.style.top = (elmnt.offsetTop - pos2) + "px";
    elmnt.style.left = (elmnt.offsetLeft - pos1) + "px";
    elmnt.style.bottom = "auto"; elmnt.style.right = "auto";
  }
  function closeDragElement() {
    document.onmouseup = null; document.onmousemove = null;
  }
}

export function initChatSystem(app, auth, db, user) {
  injectChatUI();

  _db = db;
  _uid = user.uid;
  _myName = user.displayName || user.email.split('@')[0];

  // 1. Listen for Connections (Private Chats)
  const connQuery = query(collection(db, "connections"), where("userId", "==", _uid), where("status", "==", "accepted"));

  // 2. Listen for Groups
  const groupsQuery = query(collection(db, "groups"), where("members", "array-contains", _uid));

  onSnapshot(connQuery, async (snap) => {
    _connectionsList = snap.docs.map(d => ({ ...d.data(), id: d.id }));

    // Fetch profile photos for all connections
    const profileFetches = _connectionsList.map(async (conn) => {
      try {
        const userSnap = await getDoc(doc(db, "users", conn.connectedUserId));
        const data = userSnap.exists() ? userSnap.data() : {};
        return {
          uid: conn.connectedUserId,
          name: conn.partnerName || data.name || "User",
          photo: data.photoBase64 || null,
          connId: [conn.userId, conn.connectedUserId].sort().join('_')
        };
      } catch {
        return { uid: conn.connectedUserId, name: conn.partnerName, photo: null };
      }
    });
    _allConnectionProfiles = await Promise.all(profileFetches);
    renderSidebar();
  });

    onSnapshot(groupsQuery, (snap) => {
    _groupsList = snap.docs.map(d => ({ ...d.data(), id: d.id }));
    renderSidebar();
  });

  // 3. Listen for Unread Message Notifications (to show badges in sidebar)
  const unreadQuery = query(
    collection(db, "notifications"),
    where("toUserId", "==", _uid),
    where("status", "==", "unread")
  );

  onSnapshot(unreadQuery, (snap) => {
    _unreadCounts = {};
    snap.forEach(d => {
      const n = d.data();
      if (n.type === 'message' || n.type === 'group_message') {
        const id = n.chatId;
        _unreadCounts[id] = (_unreadCounts[id] || 0) + 1;
      }
    });
    renderSidebar();
  });

  // ---- OPEN CHAT ----
  let _activeChatPartnerUid = null; // track the other user's UID for unfollow

  window.openChat = (id, name, type, photoSrc, partnerUid) => {
    activeChatId = id;
    activeChatType = type;
    _activeChatPartnerUid = partnerUid || null;

    document.getElementById('emptyChatState').style.display = 'none';
    document.getElementById('activeChatState').style.display = 'flex';
    document.getElementById('activeChatName').textContent = name;

    const avatar = document.getElementById('activeChatAvatar');
    if (photoSrc) {
      avatar.innerHTML = `<img src="${photoSrc}" style="width:100%; height:100%; border-radius:50%; object-fit:cover;">`;
    } else if (type === 'group') {
      avatar.innerHTML = `<i class="fa-solid fa-users" style="font-size:0.85rem;"></i>`;
    } else {
      avatar.textContent = name.charAt(0).toUpperCase();
    }

    // Show correct action button
    document.getElementById('leaveGroupBtn').style.display = type === 'group' ? 'inline-block' : 'none';
    const unfollowBtn = document.getElementById('unfollowChatBtn');
    unfollowBtn.style.display = type === 'private' ? 'flex' : 'none';

    document.querySelectorAll('.chat-list-item').forEach(el => el.classList.remove('active'));
    const el = document.getElementById('chat-item-' + id);
    if (el) el.classList.add('active');

    // Pre-create the chat document so the members array exists for rule checks
    if (type === 'private') {
      const chatDocRef = doc(db, "chats", id);
      setDoc(chatDocRef, {
        members: id.split('_'),
      }, { merge: true }).catch(() => {}); // silent — it's just a pre-seed
    }

    loadMessages(db, id, type, _uid);
  };

  // ---- UNFOLLOW FROM CHAT ----
  window.unfollowChatUser = async () => {
    if (!_activeChatPartnerUid) return;
    const partnerName = document.getElementById('activeChatName').textContent;
    if (!confirm(`Unfollow ${partnerName}? This will permanently delete your conversation and chat history.`)) return;

    try {
      const { deleteDoc, getDocs: _getDocs, collection: _col, doc: fsDoc, query: _q } =
        await import("https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js");

      // Build the shared chat ID (always sorted uid1_uid2)
      const chatId = activeChatId || [_uid, _activeChatPartnerUid].sort().join('_');

      // 1. Delete all messages in the chat subcollection
      try {
        const msgsSnap = await _getDocs(_col(_db, "chats", chatId, "messages"));
        const deleteMsgs = msgsSnap.docs.map(d => deleteDoc(fsDoc(_db, "chats", chatId, "messages", d.id)));
        await Promise.all(deleteMsgs);
      } catch (e) {
        console.warn("Could not delete messages:", e.message);
      }

      // 2. Delete the parent chat document
      try {
        await deleteDoc(fsDoc(_db, "chats", chatId));
      } catch (e) {
        console.warn("Could not delete chat doc:", e.message);
      }

      // 3. Delete both connection records
      await deleteDoc(fsDoc(_db, "connections", `${_uid}_${_activeChatPartnerUid}`));
      await deleteDoc(fsDoc(_db, "connections", `${_activeChatPartnerUid}_${_uid}`));

      // 4. Hide the chat panel
      if (currentUnsubscribeMessages) { currentUnsubscribeMessages(); currentUnsubscribeMessages = null; }
      document.getElementById('activeChatState').style.display = 'none';
      document.getElementById('emptyChatState').style.display = 'flex';
      activeChatId = null;
      _activeChatPartnerUid = null;

      alert(`You unfollowed ${partnerName} and the chat has been permanently deleted.`);
    } catch (err) {
      alert('Error: ' + err.message);
    }
  };

  // ---- SEND MESSAGE ----
  window.sendChatMessage = async () => {
    const input = document.getElementById('chatMessageInput');
    const text = input.value.trim();
    if (!text || !activeChatId) return;
    input.value = '';

    try {
      if (activeChatType === 'private') {
        const chatId = activeChatId;
        const msgRef = collection(db, "chats", chatId, "messages");
        await setDoc(doc(db, "chats", chatId), {
          members: chatId.split('_'),
          lastMessage: text,
          lastMessageTime: serverTimestamp()
        }, { merge: true });
        await addDoc(msgRef, {
          senderId: _uid, senderName: _myName, text, timestamp: serverTimestamp()
        });

        // Trigger notification for recipient
        const recipientUid = chatId.split('_').find(id => id !== _uid);
        if (recipientUid) {
          await addDoc(collection(db, "notifications"), {
            toUserId: recipientUid,
            fromUserId: _uid,
            fromName: _myName,
            type: "message",
            chatId: chatId,
            message: `New message from ${_myName}`,
            status: "unread",
            timestamp: serverTimestamp()
          });
        }
      } else {
        await addDoc(collection(db, "groupMessages"), {
          groupId: activeChatId,
          senderId: _uid, senderName: _myName, text, timestamp: serverTimestamp()
        });

        // Trigger notifications for all other group members
        const groupSnap = await getDoc(doc(db, "groups", activeChatId));
        if (groupSnap.exists()) {
          const members = groupSnap.data().members || [];
          const groupName = groupSnap.data().name || "Group";
          for (const memberId of members) {
            if (memberId !== _uid) {
              await addDoc(collection(db, "notifications"), {
                toUserId: memberId,
                fromUserId: _uid,
                fromName: _myName,
                type: "group_message",
                chatId: activeChatId,
                message: `New group message in ${groupName}`,
                status: "unread",
                timestamp: serverTimestamp()
              });
            }
          }
        }
      }
    } catch (err) {
      console.error("Send error:", err);
      alert("Error sending message: " + err.message);
    }
  };

  // ---- LEAVE GROUP ----
  window.leaveCurrentGroup = async () => {
    if (!activeChatId || activeChatType !== 'group') return;
    if (!confirm("Are you sure you want to leave this group?")) return;
    try {
      const ref = doc(db, "groups", activeChatId);
      const snap = await getDoc(ref);
      if (snap.exists()) {
        await updateDoc(ref, { members: snap.data().members.filter(m => m !== _uid) });
        document.getElementById('activeChatState').style.display = 'none';
        document.getElementById('emptyChatState').style.display = 'flex';
        activeChatId = null;
      }
    } catch (err) {
      alert("Error leaving group: " + err.message);
    }
  };

  // ---- SHOW CREATE GROUP MODAL ----
  window.showCreateGroupModal = async () => {
    _selectedGroupMembers.clear();

    if (_allConnectionProfiles.length === 0) {
      alert("You have no connections yet! Connect with travel partners first.");
      return;
    }

    // Reset modal
    document.getElementById('groupNameInput').value = '';
    document.getElementById('selectedMembersChips').innerHTML = '';
    renderGroupUserList();

    // Show modal
    const modal = document.getElementById('createGroupModal');
    modal.style.display = 'flex';
  };

  // ---- CONFIRM CREATE GROUP ----
  window.confirmCreateGroup = async () => {
    const groupName = document.getElementById('groupNameInput').value.trim();
    if (!groupName) {
      document.getElementById('groupNameInput').focus();
      document.getElementById('groupNameInput').style.borderColor = '#ef4444';
      setTimeout(() => document.getElementById('groupNameInput').style.borderColor = '', 1500);
      return;
    }

    const members = [_uid, ..._selectedGroupMembers];

    try {
      await addDoc(collection(_db, "groups"), {
        name: groupName,
        adminId: _uid,
        members: members,
        pendingRequests: [],
        createdAt: serverTimestamp()
      });
      window.closeGroupModal();
    } catch (err) {
      console.error("Create group error:", err);
      alert("Error creating group: " + err.message);
    }
  };
}

// ---- RENDER GROUP USER LIST (in modal) ----
function renderGroupUserList() {
  const container = document.getElementById('groupUserList');
  if (!container) return;

  if (_allConnectionProfiles.length === 0) {
    container.innerHTML = `<div style="text-align:center; padding:30px; color:var(--text-muted); font-size:0.9rem;">No connections yet.</div>`;
    return;
  }

  container.innerHTML = _allConnectionProfiles.map(profile => {
    const isSelected = _selectedGroupMembers.has(profile.uid);
    const avatarHtml = profile.photo
      ? `<img src="${profile.photo}" style="width:44px; height:44px; border-radius:50%; object-fit:cover; border:2px solid ${isSelected ? '#667eea' : 'transparent'};">`
      : `<div style="width:44px; height:44px; border-radius:50%; background:var(--primary-gradient); display:flex; align-items:center; justify-content:center; color:white; font-weight:700; font-size:1.1rem; border:2px solid ${isSelected ? 'white' : 'transparent'};">${profile.name.charAt(0).toUpperCase()}</div>`;

    return `
      <div onclick="window.toggleGroupMember('${profile.uid}', '${profile.name.replace(/'/g, "\\'")}')"
        id="group-user-${profile.uid}"
        style="display:flex; align-items:center; gap:12px; padding:10px 8px; border-radius:12px; cursor:pointer; transition:all 0.2s; ${isSelected ? 'background:rgba(102,126,234,0.12);' : ''}"
        onmouseover="if(!this.classList.contains('gm-selected')) this.style.background='rgba(255,255,255,0.05)'"
        onmouseout="if(!this.classList.contains('gm-selected')) this.style.background=''">
        <div style="position:relative; flex-shrink:0;">
          ${avatarHtml}
          ${isSelected ? `<div style="position:absolute; bottom:-2px; right:-2px; width:18px; height:18px; border-radius:50%; background:#667eea; border:2px solid var(--glass-bg-dashboard); display:flex; align-items:center; justify-content:center;"><i class="fa-solid fa-check" style="font-size:0.55rem; color:white;"></i></div>` : ''}
        </div>
        <div style="flex:1; min-width:0;">
          <div style="font-weight:600; color:var(--text-main); font-size:0.95rem;">${profile.name}</div>
          <div style="font-size:0.78rem; color:var(--text-muted);">${isSelected ? 'Added to group ✓' : 'Tap to add'}</div>
        </div>
        <div style="width:22px; height:22px; border-radius:50%; border:2px solid ${isSelected ? '#667eea' : 'var(--glass-border-input)'}; background:${isSelected ? '#667eea' : 'transparent'}; display:flex; align-items:center; justify-content:center; transition:all 0.2s;">
          ${isSelected ? '<i class="fa-solid fa-check" style="font-size:0.6rem; color:white;"></i>' : ''}
        </div>
      </div>`;
  }).join('');
}

// ---- TOGGLE MEMBER IN GROUP MODAL ----
window.toggleGroupMember = (uid, name) => {
  if (_selectedGroupMembers.has(uid)) {
    _selectedGroupMembers.delete(uid);
  } else {
    _selectedGroupMembers.add(uid);
  }
  renderGroupUserList();
  renderSelectedChips();
};

function renderSelectedChips() {
  const chips = document.getElementById('selectedMembersChips');
  if (!chips) return;

  if (_selectedGroupMembers.size === 0) {
    chips.style.padding = '0 20px';
    chips.innerHTML = '';
    return;
  }

  chips.style.padding = '10px 20px';
  chips.innerHTML = [..._selectedGroupMembers].map(uid => {
    const profile = _allConnectionProfiles.find(p => p.uid === uid);
    if (!profile) return '';
    const name = profile.name;
    return `<div style="display:inline-flex; align-items:center; gap:6px; padding:4px 10px 4px 4px; background:rgba(102,126,234,0.15); border:1px solid rgba(102,126,234,0.3); border-radius:20px; font-size:0.82rem; color:var(--text-main);">
      ${profile.photo ? `<img src="${profile.photo}" style="width:22px; height:22px; border-radius:50%; object-fit:cover;">` : `<div style="width:22px; height:22px; border-radius:50%; background:var(--primary-gradient); display:flex; align-items:center; justify-content:center; color:white; font-size:0.7rem; font-weight:700;">${name.charAt(0)}</div>`}
      <span>${name}</span>
      <span onclick="window.toggleGroupMember('${uid}', '${name.replace(/'/g, "\\'")}')" style="cursor:pointer; color:#ef4444; font-weight:700; margin-left:2px;">×</span>
    </div>`;
  }).join('');
}

// ---- RENDER SIDEBAR ----
function renderSidebar() {
  const sidebar = document.getElementById('chatSidebarList');
  if (!sidebar) return;

  let html = '';

  if (_connectionsList.length > 0) {
    html += `<div style="padding:10px 15px 4px; font-size:0.72rem; font-weight:800; color:var(--text-muted); text-transform:uppercase; letter-spacing:0.08em;">Private Chats</div>`;

    _allConnectionProfiles.forEach(profile => {
      const chatId = profile.connId;
      const isActive = activeChatId === chatId;
      const unreadCount = _unreadCounts[chatId] || 0;
      
      const avatarHtml = profile.photo
        ? `<img src="${profile.photo}" style="width:42px; height:42px; border-radius:50%; object-fit:cover; border:2px solid ${isActive ? '#667eea' : 'transparent'}; flex-shrink:0;">`
        : `<div style="width:42px; height:42px; border-radius:50%; background:var(--primary-gradient); display:flex; align-items:center; justify-content:center; color:white; font-weight:700; font-size:1.1rem; flex-shrink:0;">${profile.name.charAt(0).toUpperCase()}</div>`;

      html += `
        <div class="chat-list-item ${isActive ? 'active' : ''}" id="chat-item-${chatId}"
          onclick="window.openChat('${chatId}', '${profile.name.replace(/'/g, "\\'")}', 'private', '${profile.photo || ''}', '${profile.uid}')">
          ${avatarHtml}
          <div class="chat-list-info">
            <div class="chat-list-name">${profile.name}</div>
            <div class="chat-list-preview">${unreadCount > 0 ? `<b style="color:var(--primary-color)">${unreadCount} new messages</b>` : 'Tap to chat'}</div>
          </div>
          ${unreadCount > 0 ? `<div style="width:10px; height:10px; background:#ff4757; border-radius:50%; border:2px solid var(--glass-bg-section);"></div>` : ''}
        </div>`;
    });
  }

  if (_groupsList.length > 0) {
    html += `<div style="padding:14px 15px 4px; font-size:0.72rem; font-weight:800; color:var(--text-muted); text-transform:uppercase; letter-spacing:0.08em;">Groups</div>`;
    _groupsList.forEach(group => {
      const isActive = activeChatId === group.id;
      const unreadCount = _unreadCounts[group.id] || 0;
      
      html += `
        <div class="chat-list-item ${isActive ? 'active' : ''}" id="chat-item-${group.id}"
          onclick="window.openChat('${group.id}', '${group.name.replace(/'/g, "\\'")}', 'group', '')">
          <div style="width:42px; height:42px; border-radius:12px; background:linear-gradient(135deg, #6c5ce7, #a29bfe); color:white; display:flex; align-items:center; justify-content:center; font-size:1.1rem; flex-shrink:0;">
            <i class="fa-solid fa-users"></i>
          </div>
          <div class="chat-list-info">
            <div class="chat-list-name">${group.name}</div>
            <div class="chat-list-preview">${unreadCount > 0 ? `<b style="color:var(--primary-color)">${unreadCount} new</b>` : `${group.members ? group.members.length : 0} members`}</div>
          </div>
          ${unreadCount > 0 ? `<div style="width:10px; height:10px; background:#ff4757; border-radius:50%; border:2px solid var(--glass-bg-section);"></div>` : ''}
        </div>`;
    });
  }

  if (!html) {
    html = `<div style="padding:30px 20px; text-align:center; color:var(--text-muted); font-size:0.9rem;">
      <i class="fa-regular fa-user" style="font-size:2rem; margin-bottom:10px; display:block; opacity:0.4;"></i>
      No connections yet.<br><small>Connect with travel partners to start chatting!</small>
    </div>`;
  }

  sidebar.innerHTML = html;
}

// ---- LOAD MESSAGES ----
function loadMessages(db, id, type, myUid) {
  if (currentUnsubscribeMessages) currentUnsubscribeMessages();

  const messagesContainer = document.getElementById('chatMessages');
  messagesContainer.innerHTML = `<div style="text-align:center; color:var(--text-muted); padding:20px; font-size:0.9rem;">Loading messages...</div>`;

  // Clear unread message notifications for this chat/group
  (async () => {
    try {
      const qNotif = query(
        collection(db, "notifications"),
        where("toUserId", "==", myUid),
        where("chatId", "==", id),
        where("status", "==", "unread")
      );
      const snapNotif = await getDocs(qNotif);
      snapNotif.forEach(d => {
        deleteDoc(doc(db, "notifications", d.id));
      });
    } catch (e) {
      console.warn("Notification clear failed:", e);
    }
  })();

  let q;
  if (type === 'private') {
    q = query(collection(db, "chats", id, "messages"), orderBy("timestamp", "asc"));
  } else {
    q = query(collection(db, "groupMessages"), where("groupId", "==", id), orderBy("timestamp", "asc"));
  }

  currentUnsubscribeMessages = onSnapshot(q, (snapshot) => {
    messagesContainer.innerHTML = '';

    if (snapshot.empty) {
      messagesContainer.innerHTML = `<div style="text-align:center; color:var(--text-muted); padding:30px; font-size:0.9rem;">No messages yet.<br>Say hello! 👋</div>`;
      return;
    }

    snapshot.forEach(docSnap => {
      const msg = docSnap.data();
      const isMine = msg.senderId === myUid;

      let timeString = '';
      if (msg.timestamp) {
        timeString = msg.timestamp.toDate().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      }

      const div = document.createElement('div');
      div.className = `chat-message ${isMine ? 'chat-message-sent' : 'chat-message-received'}`;

      let nameHtml = '';
      if (!isMine && type === 'group') {
        nameHtml = `<div class="chat-sender-name">${msg.senderName || 'User'}</div>`;
      }

      div.innerHTML = `${nameHtml}<div>${msg.text}</div><div class="chat-timestamp">${timeString}</div>`;
      messagesContainer.appendChild(div);
    });

    scrollToBottom();
  }, (err) => {
    console.error("Messages Error:", err);
    if (err.message.includes('index')) {
      messagesContainer.innerHTML = `<div style="text-align:center; color:#e74c3c; padding:20px; font-size:0.9rem;">Firebase requires an index.<br><small>Check the browser console and click the link to build it.</small></div>`;
    } else {
      messagesContainer.innerHTML = `<div style="text-align:center; color:#e74c3c; padding:20px; font-size:0.9rem;">Error loading messages.<br><small>${err.message}</small></div>`;
    }
  });
}

function scrollToBottom() {
  setTimeout(() => {
    const msgs = document.getElementById('chatMessages');
    if (msgs) msgs.scrollTop = msgs.scrollHeight;
  }, 100);
}
