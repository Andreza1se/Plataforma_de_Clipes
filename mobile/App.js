import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator, Alert, FlatList, KeyboardAvoidingView, Linking, Modal, Platform, Pressable,
  RefreshControl, ScrollView, StatusBar, StyleSheet, Text, TextInput, View,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { VideoView, useVideoPlayer } from 'expo-video';
import { LinearGradient } from 'expo-linear-gradient';
import { useFonts } from 'expo-font';
import {
  DMSans_400Regular, DMSans_500Medium, DMSans_600SemiBold, DMSans_700Bold,
} from '@expo-google-fonts/dm-sans';
import {
  SpaceGrotesk_500Medium, SpaceGrotesk_600SemiBold, SpaceGrotesk_700Bold,
} from '@expo-google-fonts/space-grotesk';
import { API_URL } from './config';

/* ---------- Cores do site (style.css) ---------- */
const C = {
  bg: '#111411', panel: '#191e1a', panel2: '#202621', line: '#313a32',
  text: '#f0f2ec', muted: '#9ba69b', lime: '#c6f36b', limeText: '#17200e',
};
const F = {
  body: 'DMSans_400Regular', bodyBold: 'DMSans_700Bold', bodySemi: 'DMSans_600SemiBold',
  head: 'SpaceGrotesk_600SemiBold', headBold: 'SpaceGrotesk_700Bold',
};

/* ---------- Comunidades (iguais às do site) ---------- */
const communities = [
  { id: 'neymar', name: 'Brasileirão Insane Moments', members: '24,8 mil', icon: '⚽', ring: ['#c6f36b', '#62d3a2', '#e1f781'], category: 'Futebol' },
  { id: 'army', name: 'ARMY Forever Jungkook Postagem', members: '18,2 mil', icon: '💜', ring: ['#d98bff', '#9173ff', '#e99eff'], category: 'K-pop' },
  { id: 'doramas', name: 'Dorameiros', members: '12,6 mil', icon: '🎞️', ring: ['#ffb27d', '#ff6688', '#ffd182'], category: 'Doramas' },
  { id: 'anime', name: 'Anime edits', members: '9,4 mil', icon: '🌸', ring: ['#ff8dc7', '#c787ff', '#ffa2bb'], category: 'Anime' },
  { id: 'cinema', name: 'Cena & série', members: '7,1 mil', icon: '🎬', ring: ['#80d1ff', '#7388ff', '#9fe4e5'], category: 'Séries' },
  { id: 'memes', name: 'Laje dos Memes', members: '5,2 mil', icon: '😂', ring: ['#ffe9a0', '#f5b9dd', '#a7a0ff'], category: 'Memes' },
];

/* Fundos das miniaturas (aproximação dos gradientes do site) */
const THUMBS = {
  'thumb-field': ['#a76c3d', '#4f6b44', '#202c24'],
  'thumb-stage': ['#db815e', '#703e3e', '#27201e'],
  'thumb-road': ['#71968b', '#273b3b', '#131c19'],
  'thumb-ball': ['#131916', '#1e2931', '#7294ba'],
};

const USERS_KEY = 'fanclips-mobile-users';
const USER_KEY = 'fanclips-mobile-user';
const LIKES_KEY = 'fanclips-mobile-likes';
const WATCHED_KEY = 'fanclips-mobile-watched';
const TOP = Platform.OS === 'android' ? StatusBar.currentHeight || 24 : 44;

/* Mesmas contas de demonstração do site (as contas ficam só neste aparelho) */
const starterUsers = [
  { id: 'u1', name: 'Ana Costa', email: 'ana@fanclips.app', password: 'demo123', role: 'Usuário' },
  { id: 'u2', name: 'Rafael Lima', email: 'rafael@fanclips.app', password: 'demo123', role: 'Usuário' },
  { id: 'u3', name: 'Marina Alves', email: 'marina@fanclips.app', password: 'demo123', role: 'Usuário' },
  { id: 'admin', name: 'Caio Admin', email: 'admin@fanclips.app', password: 'admin123', role: 'Admin' },
];

/* Token de segurança (CSRF) que o servidor exige em POST/PATCH, igual ao site */
async function getCsrf() {
  const res = await fetch(`${API_URL}/`);
  const raw = res.headers.get('set-cookie') || '';
  const match = raw.match(/XSRF-TOKEN=([^;,\s]+)/);
  if (!match) throw new Error('Não consegui obter o token de segurança do servidor.');
  return match[1];
}

const fmtDuration = (ms) => {
  const s = Math.max(1, Math.round((ms || 30000) / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

const fullUrl = (p) => (p ? (p.startsWith('http') ? p : `${API_URL}${p}`) : null);
const initials = (n = 'FC') => n.split(/\s+/).slice(0, 2).map((x) => x[0]).join('').toUpperCase();

/* ---------- Miniatura ---------- */
function Thumb({ clip, style, children }) {
  return (
    <LinearGradient colors={THUMBS[clip.theme] || THUMBS['thumb-field']} style={[st.thumb, style]}>
      <Text style={st.thumbArt}>{clip.art}</Text>
      <LinearGradient colors={['transparent', '#0b0e0bd9']} style={st.thumbShade} pointerEvents="none" />
      {children}
    </LinearGradient>
  );
}

/* ---------- Card de clipe ---------- */
function ClipCard({ clip, onPress }) {
  return (
    <Pressable style={st.card} onPress={onPress}>
      <Thumb clip={clip} style={{ width: 128, minHeight: 116 }}>
        <Text style={st.duration}>{clip.duration}</Text>
      </Thumb>
      <View style={st.cardCopy}>
        <View style={st.meta}>
          <View style={st.dot}><Text style={st.dotText}>{initials(clip.creator)}</Text></View>
          <Text style={st.metaText} numberOfLines={1}>{clip.creator} · {clip.date}</Text>
        </View>
        <Text style={st.cardTitle} numberOfLines={2}>{clip.title}</Text>
        <Text style={st.cardDesc} numberOfLines={2}>{clip.description}</Text>
        <View style={st.footer}>
          <Text style={st.metaText}>◉ {clip.views.toLocaleString('pt-BR')}</Text>
          <Text style={st.metaText}>♥ {clip.likes.toLocaleString('pt-BR')}</Text>
          <View style={st.chip}><Text style={st.chipText}>{clip.category}</Text></View>
        </View>
      </View>
    </Pressable>
  );
}

/* ---------- Faixa "Suas comunidades" ---------- */
function Ring({ item, onPress }) {
  return (
    <Pressable style={st.fandomItem} onPress={onPress}>
      <LinearGradient colors={item.ring} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={st.ring}>
        <View style={st.ringInner}><Text style={{ fontSize: 23 }}>{item.icon}</Text></View>
      </LinearGradient>
      <Text style={st.fandomName} numberOfLines={1}>{item.name}</Text>
      <Text style={st.fandomSmall}>{item.members} fãs</Text>
    </Pressable>
  );
}

function Heading({ eyebrow, title, subtitle }) {
  return (
    <View style={st.heading}>
      <Text style={st.eyebrow}>{eyebrow}</Text>
      <Text style={st.h1}>{title}</Text>
      <Text style={st.sub}>{subtitle}</Text>
    </View>
  );
}

/* ---------- Player (detalhe do clipe) ---------- */
function Player({ clip, liked, onLike, onClose }) {
  const source = fullUrl(clip.url);
  const player = useVideoPlayer(source, (p) => { p.loop = true; p.play(); });

  return (
    <Modal visible animationType="slide" onRequestClose={onClose}>
      <View style={[st.screen, { paddingTop: TOP }]}>
        <View style={st.modalHeader}>
          <Pressable onPress={onClose} hitSlop={12}><Text style={st.back}>← Voltar</Text></Pressable>
        </View>
        {source ? (
          <VideoView player={player} style={st.video} nativeControls contentFit="contain" />
        ) : (
          <Thumb clip={clip} style={st.video}>
            {clip.tiktokUrl ? (
              <Pressable style={[st.btn, st.btnPrimary, { position: 'absolute', bottom: 24 }]} onPress={() => Linking.openURL(clip.tiktokUrl)}>
                <Text style={st.btnPrimaryText}>Abrir no TikTok</Text>
              </Pressable>
            ) : null}
          </Thumb>
        )}
        <ScrollView contentContainerStyle={{ padding: 18 }}>
          <Text style={st.eyebrow}>{clip.category}</Text>
          <Text style={st.modalTitle}>{clip.title}</Text>
          <Text style={st.metaText}>{clip.creator} · {clip.date}</Text>
          <Text style={st.modalDesc}>{clip.description}</Text>
          {clip.music ? <Text style={st.music}>♫ {clip.music}</Text> : null}
          <Pressable style={[st.btn, liked ? st.btnSubtle : st.btnPrimary]} onPress={onLike}>
            <Text style={liked ? st.btnSubtleText : st.btnPrimaryText}>
              {liked ? '♥ Curtido' : '♡ Curtir'} · {clip.likes + (liked ? 1 : 0)}
            </Text>
          </Pressable>
        </ScrollView>
      </View>
    </Modal>
  );
}


/* ---------- Campo de formulário ---------- */
function Field({ label, ...props }) {
  return (
    <View style={{ marginTop: 14 }}>
      <Text style={st.label}>{label}</Text>
      <TextInput style={st.input} placeholderTextColor={C.muted} autoCapitalize="none" {...props} />
    </View>
  );
}

/* ---------- Login / Cadastro ---------- */
function AuthScreen({ users, onAuth, onRegister, reason }) {
  const [mode, setMode] = useState('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const submit = () => {
    const mail = email.trim().toLowerCase();
    if (mode === 'register') {
      if (name.trim().length < 2) return Alert.alert('Nome', 'Digite seu nome.');
      if (!mail.includes('@')) return Alert.alert('E-mail', 'Digite um e-mail válido.');
      if (password.length < 6) return Alert.alert('Senha', 'A senha precisa ter pelo menos 6 caracteres.');
      if (users.some((u) => u.email.toLowerCase() === mail)) return Alert.alert('Ops', 'Esse e-mail já tem cadastro.');
      onRegister({ id: `m${Date.now()}`, name: name.trim(), email: mail, password, role: 'Usuário' });
      return;
    }
    const user = users.find((u) => u.email.toLowerCase() === mail);
    if (!user) return Alert.alert('Ops', 'Conta não encontrada. Crie uma conta para continuar.');
    if (user.password !== password) return Alert.alert('Ops', 'Senha incorreta.');
    onAuth(user);
  };

  return (
    <ScrollView contentContainerStyle={{ padding: 18, paddingBottom: 140 }} keyboardShouldPersistTaps="handled">
      <Heading
        eyebrow={reason || 'Sua conta'}
        title={mode === 'register' ? 'Criar conta' : 'Entrar na FanClips'}
        subtitle={mode === 'register' ? 'Junte-se à comunidade de criadores.' : 'Acesse seu perfil e seus clipes.'}
      />
      {mode === 'register' ? <Field label="Nome" value={name} onChangeText={setName} autoCapitalize="words" /> : null}
      <Field label="E-mail" value={email} onChangeText={setEmail} keyboardType="email-address" />
      <Field label="Senha" value={password} onChangeText={setPassword} secureTextEntry />
      <Pressable style={[st.btn, st.btnPrimary]} onPress={submit}>
        <Text style={st.btnPrimaryText}>{mode === 'register' ? 'Criar conta' : 'Entrar'}</Text>
      </Pressable>
      <Pressable onPress={() => setMode(mode === 'register' ? 'login' : 'register')} style={{ marginTop: 18, alignItems: 'center' }}>
        <Text style={st.small}>
          {mode === 'register' ? 'Já tem conta? ' : 'Ainda não tem conta? '}
          <Text style={st.link}>{mode === 'register' ? 'Entrar' : 'Criar uma conta'}</Text>
        </Text>
      </Pressable>
      <View style={st.notice}>
        <Text style={st.small}>Acesso de demonstração: <Text style={{ color: C.text }}>admin@fanclips.app</Text> · senha: <Text style={{ color: C.text }}>admin123</Text></Text>
        <Text style={[st.small, { marginTop: 6 }]}>As contas ficam salvas só neste aparelho, como no site.</Text>
      </View>
    </ScrollView>
  );
}

/* ---------- Criar clipe (envio de vídeo) ---------- */
function UploadScreen({ user, clipsCount, onDone }) {
  const [asset, setAsset] = useState(null);
  const [tiktok, setTiktok] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [communityId, setCommunityId] = useState(communities[0].id);
  const [sending, setSending] = useState(false);

  const pick = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['videos'], quality: 1 });
    if (!result.canceled && result.assets?.length) {
      const a = result.assets[0];
      if (a.fileSize && a.fileSize > 20 * 1024 * 1024) {
        Alert.alert('Vídeo grande demais', 'O servidor aceita vídeos de até 20 MB. Escolha um menor ou corte o vídeo antes.');
        return;
      }
      setAsset(a);
      setTiktok('');
    }
  };

  const send = async () => {
    const link = tiktok.trim();
    if (!asset && !link) return Alert.alert('Falta o vídeo', 'Escolha um vídeo ou informe um link do TikTok.');
    if (link && !/^https:\/\/(www\.)?tiktok\.com\/@[^/]+\/video\/\d+/i.test(link)) {
      return Alert.alert('Link inválido', 'Informe o link de um vídeo público do TikTok.');
    }
    if (title.trim().length < 4) return Alert.alert('Título', 'O título precisa ter pelo menos 4 letras.');
    if (description.trim().length < 10) return Alert.alert('Descrição', 'A descrição precisa ter pelo menos 10 letras.');

    const community = communities.find((c) => c.id === communityId);
    const payload = new FormData();
    payload.append('title', title.trim());
    payload.append('description', description.trim());
    payload.append('community', community.id);
    payload.append('category', community.category);
    payload.append('creator', user.name);
    payload.append('userId', String(user.id));
    payload.append('music', 'Som original do vídeo');
    payload.append('musicId', 'original-audio');
    payload.append('duration', fmtDuration(asset?.duration));
    payload.append('art', community.icon);
    payload.append('theme', ['thumb-field', 'thumb-ball', 'thumb-stage', 'thumb-road'][clipsCount % 4]);
    if (asset) {
      const mime = asset.mimeType || 'video/mp4';
      const ext = mime.includes('quicktime') ? 'mov' : mime.includes('webm') ? 'webm' : 'mp4';
      payload.append('video', { uri: asset.uri, name: `clip.${ext}`, type: mime });
    } else {
      payload.append('tiktokUrl', link);
    }

    try {
      setSending(true);
      const token = await getCsrf();
      const res = await fetch(`${API_URL}/api/clips`, {
        method: 'POST',
        headers: { 'X-XSRF-TOKEN': token, Accept: 'application/json' },
        body: payload,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || data.messages?.[0]?.message || `Erro ${res.status}`);
      setAsset(null); setTiktok(''); setTitle(''); setDescription('');
      Alert.alert('Clipe enviado!', 'Ele foi para revisão e aparece no feed quando for aprovado.');
      onDone();
    } catch (e) {
      Alert.alert('Não foi possível enviar', e.message || 'Erro de conexão com o servidor.');
    } finally {
      setSending(false);
    }
  };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={{ padding: 18, paddingBottom: 160 }} keyboardShouldPersistTaps="handled">
        <Heading eyebrow="Compartilhe o momento" title="Criar Clip" subtitle="Envie um vídeo de até 20 MB ou um link público do TikTok." />

        <Pressable style={[st.btn, st.btnSubtle]} onPress={pick}>
          <Text style={st.btnSubtleText}>{asset ? '✓ Vídeo escolhido · trocar' : '＋ Escolher vídeo da galeria'}</Text>
        </Pressable>
        {asset ? <Text style={[st.small, { marginTop: 8 }]}>Duração: {fmtDuration(asset.duration)}</Text> : null}

        <Field label="…ou link do TikTok" value={tiktok} editable={!asset} placeholder="https://www.tiktok.com/@usuario/video/123"
          onChangeText={setTiktok} keyboardType="url" />
        <Field label="Título" value={title} onChangeText={setTitle} autoCapitalize="sentences" maxLength={80} />
        <Field label="Descrição" value={description} onChangeText={setDescription} autoCapitalize="sentences"
          multiline maxLength={300} style={[st.input, { minHeight: 80, textAlignVertical: 'top' }]} />

        <Text style={[st.label, { marginTop: 14 }]}>Comunidade</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 6 }}>
          {communities.map((c) => (
            <Pressable key={c.id} onPress={() => setCommunityId(c.id)}
              style={[st.tag, communityId === c.id && { borderColor: C.lime, backgroundColor: '#26311f' }]}>
              <Text style={[st.tagText, communityId === c.id && { color: C.lime }]}>{c.icon} {c.name}</Text>
            </Pressable>
          ))}
        </View>

        <Pressable style={[st.btn, st.btnPrimary, sending && { opacity: 0.6 }]} onPress={send} disabled={sending}>
          {sending ? <ActivityIndicator color={C.limeText} /> : <Text style={st.btnPrimaryText}>Enviar para revisão</Text>}
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

/* ---------- Perfil ---------- */
function ProfileScreen({ user, allClips, onLogout, onOpen, onApproved }) {
  const mine = allClips.filter((c) => c.userId === user.id);
  const pending = allClips.filter((c) => c.status === 'Pendente');

  const approve = async (clip) => {
    try {
      const token = await getCsrf();
      const id = clip.id.replace('server-', '');
      const res = await fetch(`${API_URL}/api/clips/${id}`, {
        method: 'PATCH',
        headers: { 'X-XSRF-TOKEN': token, 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ status: 'Publicado' }),
      });
      if (!res.ok) throw new Error(`Erro ${res.status}`);
      onApproved();
    } catch (e) {
      Alert.alert('Não foi possível aprovar', e.message);
    }
  };

  return (
    <ScrollView contentContainerStyle={{ padding: 18, paddingBottom: 140, gap: 14 }}>
      <View style={st.profileHead}>
        <LinearGradient colors={[C.lime, '#62d3a2', '#8dbbff']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={st.avatarRing}>
          <View style={st.avatarInner}><Text style={st.avatarText}>{initials(user.name)}</Text></View>
        </LinearGradient>
        <View style={{ flex: 1 }}>
          <Text style={st.h1}>{user.name}</Text>
          <Text style={st.small}>{user.email} · {user.role}</Text>
        </View>
      </View>
      <Pressable style={[st.btn, st.btnSubtle, { alignSelf: 'flex-start', marginTop: 0 }]} onPress={onLogout}>
        <Text style={st.btnSubtleText}>Sair da conta</Text>
      </Pressable>

      {user.role === 'Admin' ? (
        <View>
          <Text style={[st.h2, { fontSize: 18, marginBottom: 10 }]}>Para aprovar ({pending.length})</Text>
          {pending.length === 0 ? <Text style={st.small}>Nenhum clipe pendente.</Text> : null}
          {pending.map((clip) => (
            <View key={clip.id} style={{ marginBottom: 12 }}>
              <ClipCard clip={clip} onPress={() => onOpen(clip)} />
              <Pressable style={[st.btn, st.btnPrimary, { marginTop: 8 }]} onPress={() => approve(clip)}>
                <Text style={st.btnPrimaryText}>Aprovar e publicar</Text>
              </Pressable>
            </View>
          ))}
        </View>
      ) : null}

      <Text style={[st.h2, { fontSize: 18 }]}>Meus clipes ({mine.length})</Text>
      {mine.length === 0 ? <Text style={st.small}>Você ainda não enviou nenhum clipe. Use a aba Criar.</Text> : null}
      {mine.map((clip) => (
        <View key={clip.id} style={{ gap: 6 }}>
          <ClipCard clip={clip} onPress={() => onOpen(clip)} />
          <Text style={[st.small, { color: clip.status === 'Publicado' ? C.lime : '#ff9366' }]}>● {clip.status}</Text>
        </View>
      ))}
    </ScrollView>
  );
}

/* ---------- App ---------- */
export default function App() {
  const [fontsLoaded, fontError] = useFonts({
    DMSans_400Regular, DMSans_500Medium, DMSans_600SemiBold, DMSans_700Bold,
    SpaceGrotesk_500Medium, SpaceGrotesk_600SemiBold, SpaceGrotesk_700Bold,
  });
  const [allClips, setAllClips] = useState([]);
  const [users, setUsers] = useState(starterUsers);
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [view, setView] = useState('feed');
  const [query, setQuery] = useState('');
  const [community, setCommunity] = useState('');
  const [selected, setSelected] = useState(null);
  const [likes, setLikes] = useState([]);
  const [watched, setWatched] = useState([]);

  const load = useCallback(async () => {
    try {
      setError('');
      const res = await fetch(`${API_URL}/api/clips`);
      if (!res.ok) throw new Error(`Erro ${res.status}`);
      const data = await res.json();
      setAllClips(data);
    } catch {
      setError(`Não consegui falar com o servidor em ${API_URL}.\nConfira o IP em config.js e se o backend está rodando.`);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load();
    (async () => {
      try {
        setLikes(JSON.parse((await AsyncStorage.getItem(LIKES_KEY)) || '[]'));
        setWatched(JSON.parse((await AsyncStorage.getItem(WATCHED_KEY)) || '[]'));
        const saved = JSON.parse((await AsyncStorage.getItem(USERS_KEY)) || 'null');
        const list = saved || starterUsers;
        setUsers(list);
        const uid = await AsyncStorage.getItem(USER_KEY);
        if (uid) setUser(list.find((u) => u.id === uid) || null);
      } catch {}
    })();
  }, [load]);

  const clips = useMemo(() => allClips.filter((c) => c.status === 'Publicado'), [allClips]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return clips.filter((c) =>
      (view !== 'watched' || watched.includes(c.id)) &&
      (!community || c.community === community) &&
      (!q || `${c.title} ${c.description} ${c.creator} ${c.category}`.toLowerCase().includes(q)));
  }, [clips, query, community, view, watched]);

  const openClip = (clip) => {
    setSelected(clip);
    if (!watched.includes(clip.id)) {
      const next = [...watched, clip.id];
      setWatched(next);
      AsyncStorage.setItem(WATCHED_KEY, JSON.stringify(next));
    }
  };
  const login = (u) => { setUser(u); AsyncStorage.setItem(USER_KEY, u.id); };
  const register = (u) => {
    const list = [...users, u];
    setUsers(list);
    AsyncStorage.setItem(USERS_KEY, JSON.stringify(list));
    login(u);
  };
  const logout = () => { setUser(null); AsyncStorage.removeItem(USER_KEY); setView('feed'); };

  const toggleLike = (id) => {
    if (!user) { setSelected(null); setView('profile'); Alert.alert('Entre na sua conta', 'Faça login para curtir clipes.'); return; }
    const next = likes.includes(id) ? likes.filter((x) => x !== id) : [...likes, id];
    setLikes(next);
    AsyncStorage.setItem(LIKES_KEY, JSON.stringify(next));
  };
  const goCommunity = (id) => { setCommunity(id); setView('feed'); };
  const goView = (v) => { setView(v); setCommunity(''); };

  if (!fontsLoaded && !fontError) {
    return <View style={[st.screen, st.center]}><ActivityIndicator color={C.lime} size="large" /></View>;
  }

  const activeCommunity = communities.find((c) => c.id === community);
  const title = view === 'watched' ? 'Assistidos'
    : activeCommunity ? activeCommunity.name : 'Clipes para você';

  const header = (
    <View>
      <Heading
        eyebrow="Fandoms em primeiro lugar"
        title={title}
        subtitle="Clipes curtos dos universos que você ama, com a trilha sonora certa."
      />
      {activeCommunity ? (
        <Pressable style={[st.btn, st.btnSubtle, st.clear]} onPress={() => setCommunity('')}>
          <Text style={st.btnSubtleText}>✕ Limpar filtro da comunidade</Text>
        </Pressable>
      ) : null}
      <View style={st.divider} />
      <View style={st.sectionLine}>
        <View style={{ flex: 1 }}>
          <Text style={st.h2}>Suas comunidades</Text>
          <Text style={st.small}>Entre no fandom. Compartilhe o momento.</Text>
        </View>
        <Pressable onPress={() => goView('communities')}><Text style={st.link}>Ver todas</Text></Pressable>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 18, paddingVertical: 16 }}>
        {communities.map((item) => <Ring key={item.id} item={item} onPress={() => goCommunity(item.id)} />)}
      </ScrollView>
      <View style={st.divider} />
      <View style={[st.sectionLine, { marginTop: 18, marginBottom: 12 }]}>
        <Text style={[st.h2, { flex: 1, fontSize: 18 }]}>{view === 'watched' ? 'Seu histórico' : 'Mais recentes'}</Text>
        <Text style={st.small}>{visible.length} clipes</Text>
      </View>
    </View>
  );

  return (
    <View style={[st.screen, { paddingTop: TOP }]}>
      <StatusBar barStyle="light-content" backgroundColor={C.bg} />

      {/* Topbar */}
      <View style={st.topbar}>
        <View style={st.brandMark}><Text style={st.brandMarkText}>F</Text></View>
        <Text style={st.brand}>FanClips</Text>
        <View style={st.search}>
          <Text style={{ color: C.muted, fontSize: 18 }}>⌕</Text>
          <TextInput
            style={st.searchInput} value={query} onChangeText={setQuery}
            placeholder="Buscar clipe" placeholderTextColor={C.muted}
          />
        </View>
      </View>

      {view === 'create' ? (
        user ? <UploadScreen user={user} clipsCount={allClips.length} onDone={() => { load(); setView('profile'); }} />
          : <AuthScreen users={users} onAuth={login} onRegister={register} reason="Para enviar clipes" />
      ) : view === 'profile' ? (
        user ? <ProfileScreen user={user} allClips={allClips} onLogout={logout} onOpen={openClip} onApproved={load} />
          : <AuthScreen users={users} onAuth={login} onRegister={register} />
      ) : view === 'communities' ? (
        <ScrollView contentContainerStyle={{ padding: 18, paddingBottom: 120, gap: 14 }}>
          <Heading eyebrow="Encontre sua galera" title="Comunidades"
            subtitle="Cada fandom tem seu espaço. Entre na conversa e compartilhe seus clipes favoritos." />
          {communities.map((item) => (
            <View key={item.id} style={st.communityCard}>
              <LinearGradient colors={item.ring} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={st.communityArt}>
                <Text style={{ fontSize: 38 }}>{item.icon}</Text>
              </LinearGradient>
              <View style={{ flex: 1, gap: 4 }}>
                <Text style={st.eyebrow}>{item.category}</Text>
                <Text style={st.communityName}>{item.name}</Text>
                <Text style={st.small}>{item.members} fãs trocando edits, cenas favoritas e novidades.</Text>
                <Pressable style={[st.btn, st.btnSubtle, { alignSelf: 'flex-start', marginTop: 8 }]} onPress={() => goCommunity(item.id)}>
                  <Text style={st.btnSubtleText}>Abrir comunidade</Text>
                </Pressable>
              </View>
            </View>
          ))}
        </ScrollView>
      ) : loading ? (
        <ActivityIndicator style={{ marginTop: 40 }} color={C.lime} size="large" />
      ) : error ? (
        <View style={st.center}>
          <Text style={st.errorText}>{error}</Text>
          <Pressable style={[st.btn, st.btnPrimary]} onPress={() => { setLoading(true); load(); }}>
            <Text style={st.btnPrimaryText}>Tentar de novo</Text>
          </Pressable>
        </View>
      ) : (
        <FlatList
          data={visible}
          keyExtractor={(c) => c.id}
          ListHeaderComponent={header}
          contentContainerStyle={{ padding: 18, paddingBottom: 120, gap: 14 }}
          refreshControl={<RefreshControl refreshing={refreshing} tintColor={C.lime} colors={[C.lime]}
            progressBackgroundColor={C.panel} onRefresh={() => { setRefreshing(true); load(); }} />}
          ListEmptyComponent={
            <View style={st.empty}>
              <Text style={st.h2}>{view === 'watched' ? 'Seu histórico está vazio' : 'Nenhum clipe encontrado'}</Text>
              <Text style={[st.small, { textAlign: 'center', marginTop: 6 }]}>
                {view === 'watched' ? 'Abra um clipe para ele aparecer aqui.' : 'Tente mudar a busca ou escolha outra comunidade.'}
              </Text>
            </View>
          }
          renderItem={({ item }) => <ClipCard clip={item} onPress={() => openClip(item)} />}
        />
      )}

      {/* Barra de baixo */}
      <View style={st.nav}>
        {[
          ['feed', '⌂', 'Para você'],
          ['communities', '◉', 'Grupos'],
          ['watched', '✓', 'Assistidos'],
          ['create', '＋', 'Criar'],
          ['profile', '☺', 'Perfil'],
        ].map(([id, icon, label]) => (
          <Pressable key={id} style={st.navBtn} onPress={() => goView(id)}>
            <Text style={[st.navIcon, view === id && { color: C.lime }]}>{icon}</Text>
            <Text style={[st.navLabel, view === id && { color: C.lime }]}>{label}</Text>
          </Pressable>
        ))}
      </View>

      {selected ? (
        <Player key={selected.id} clip={selected} liked={likes.includes(selected.id)}
          onLike={() => toggleLike(selected.id)} onClose={() => setSelected(null)} />
      ) : null}
    </View>
  );
}

const st = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 16 },
  errorText: { color: '#ff9366', textAlign: 'center', lineHeight: 22, fontFamily: F.body },

  topbar: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 18, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: C.line, backgroundColor: C.bg },
  brandMark: { width: 30, height: 30, borderRadius: 8, backgroundColor: C.lime, alignItems: 'center', justifyContent: 'center' },
  brandMarkText: { color: C.limeText, fontFamily: F.headBold, fontSize: 16 },
  brand: { color: C.text, fontFamily: F.headBold, fontSize: 18 },
  search: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, height: 38, paddingHorizontal: 12, backgroundColor: C.panel, borderWidth: 1, borderColor: C.line, borderRadius: 7 },
  searchInput: { flex: 1, color: C.text, fontFamily: F.body, fontSize: 13, paddingVertical: 0 },

  heading: { paddingTop: 8 },
  eyebrow: { color: C.lime, fontFamily: F.bodyBold, fontSize: 10, letterSpacing: 1, textTransform: 'uppercase' },
  h1: { color: C.text, fontFamily: F.head, fontSize: 30, marginTop: 7, marginBottom: 7 },
  sub: { color: C.muted, fontFamily: F.body, fontSize: 15, lineHeight: 22 },
  h2: { color: C.text, fontFamily: F.head, fontSize: 15 },
  small: { color: C.muted, fontFamily: F.body, fontSize: 11, marginTop: 2 },
  link: { color: C.lime, fontFamily: F.body, fontSize: 12 },
  divider: { height: 1, backgroundColor: C.line, marginTop: 18 },
  sectionLine: { flexDirection: 'row', alignItems: 'center', marginTop: 18 },
  clear: { alignSelf: 'flex-start', marginTop: 14 },

  fandomItem: { width: 82, alignItems: 'center', gap: 6 },
  ring: { width: 62, height: 62, borderRadius: 31, padding: 3 },
  ringInner: { flex: 1, borderRadius: 29, borderWidth: 3, borderColor: C.bg, backgroundColor: C.panel, alignItems: 'center', justifyContent: 'center' },
  fandomName: { color: C.text, fontFamily: F.bodyBold, fontSize: 10, maxWidth: 82 },
  fandomSmall: { color: C.muted, fontFamily: F.body, fontSize: 9 },

  card: { flexDirection: 'row', backgroundColor: C.panel, borderWidth: 1, borderColor: C.line, borderRadius: 8, overflow: 'hidden', minHeight: 116 },
  thumb: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  thumbArt: { fontSize: 44 },
  thumbShade: { position: 'absolute', left: 0, right: 0, bottom: 0, height: '55%' },
  duration: { position: 'absolute', right: 9, bottom: 8, backgroundColor: '#080a08c9', color: C.text, fontFamily: F.body, fontSize: 10, paddingHorizontal: 6, paddingVertical: 4, borderRadius: 3, overflow: 'hidden' },
  cardCopy: { flex: 1, padding: 12 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dot: { width: 22, height: 22, borderRadius: 11, backgroundColor: '#31402e', alignItems: 'center', justifyContent: 'center' },
  dotText: { color: C.lime, fontFamily: F.bodyBold, fontSize: 9 },
  metaText: { color: C.muted, fontFamily: F.body, fontSize: 10, flexShrink: 1 },
  cardTitle: { color: C.text, fontFamily: F.head, fontSize: 15, marginTop: 8, marginBottom: 4 },
  cardDesc: { color: C.muted, fontFamily: F.body, fontSize: 11, lineHeight: 16 },
  footer: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 10 },
  chip: { borderWidth: 1, borderColor: '#394438', borderRadius: 20, paddingHorizontal: 8, paddingVertical: 4 },
  chipText: { color: '#b5c2ad', fontFamily: F.body, fontSize: 9 },

  communityCard: { flexDirection: 'row', gap: 14, padding: 14, backgroundColor: C.panel, borderWidth: 1, borderColor: C.line, borderRadius: 8, alignItems: 'center' },
  communityArt: { width: 78, height: 78, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  communityName: { color: C.text, fontFamily: F.head, fontSize: 18 },

  empty: { alignItems: 'center', padding: 30 },

  btn: { paddingVertical: 11, paddingHorizontal: 16, borderRadius: 6, alignItems: 'center', borderWidth: 1, borderColor: 'transparent', marginTop: 16 },
  btnPrimary: { backgroundColor: C.lime },
  btnPrimaryText: { color: C.limeText, fontFamily: F.bodyBold, fontSize: 13 },
  btnSubtle: { backgroundColor: C.panel2, borderColor: C.line },
  btnSubtleText: { color: C.text, fontFamily: F.bodyBold, fontSize: 12 },

  nav: { position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', justifyContent: 'space-around', backgroundColor: '#151915f5', borderTopWidth: 1, borderTopColor: C.line, paddingTop: 9, paddingBottom: 22 },
  navBtn: { alignItems: 'center', gap: 4, flex: 1 },
  navIcon: { color: C.muted, fontSize: 18 },
  navLabel: { color: C.muted, fontFamily: F.body, fontSize: 9 },

  label: { color: C.muted, fontFamily: F.bodySemi, fontSize: 12, marginBottom: 6 },
  input: { backgroundColor: C.panel, borderWidth: 1, borderColor: C.line, borderRadius: 6, color: C.text, fontFamily: F.body, fontSize: 14, paddingHorizontal: 12, paddingVertical: 10 },
  notice: { marginTop: 22, padding: 12, borderRadius: 6, backgroundColor: C.panel, borderWidth: 1, borderColor: C.line },
  tag: { borderWidth: 1, borderColor: C.line, backgroundColor: C.panel, borderRadius: 6, paddingHorizontal: 10, paddingVertical: 8 },
  tagText: { color: C.text, fontFamily: F.body, fontSize: 12 },
  profileHead: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingTop: 8 },
  avatarRing: { width: 64, height: 64, borderRadius: 32, padding: 3 },
  avatarInner: { flex: 1, borderRadius: 29, backgroundColor: C.panel2, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: C.lime, fontFamily: F.headBold, fontSize: 20 },

  modalHeader: { paddingHorizontal: 18, paddingVertical: 12 },
  back: { color: C.lime, fontFamily: F.bodyBold, fontSize: 15 },
  video: { width: '100%', aspectRatio: 9 / 16, maxHeight: '58%', backgroundColor: '#000', alignItems: 'center', justifyContent: 'center' },
  modalTitle: { color: C.text, fontFamily: F.head, fontSize: 22, marginVertical: 6 },
  modalDesc: { color: C.muted, fontFamily: F.body, fontSize: 14, lineHeight: 21, marginTop: 12 },
  music: { color: '#d7e2d0', fontFamily: F.body, marginTop: 10 },
});
