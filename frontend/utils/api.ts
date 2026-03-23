import AsyncStorage from '@react-native-async-storage/async-storage';

const API_URL = process.env.EXPO_PUBLIC_BACKEND_URL || '';

async function getAuthHeaders(): Promise<HeadersInit> {
  const token = await AsyncStorage.getItem('session_token');
  return {
    'Content-Type': 'application/json',
    ...(token ? { 'Authorization': `Bearer ${token}` } : {}),
  };
}

export async function apiGet(endpoint: string) {
  const headers = await getAuthHeaders();
  const response = await fetch(`${API_URL}/api${endpoint}`, {
    headers,
    credentials: 'include',
  });
  if (!response.ok) {
    throw new Error(`API Error: ${response.status}`);
  }
  return response.json();
}

export async function apiPost(endpoint: string, data: any) {
  const headers = await getAuthHeaders();
  const response = await fetch(`${API_URL}/api${endpoint}`, {
    method: 'POST',
    headers,
    body: JSON.stringify(data),
    credentials: 'include',
  });
  if (!response.ok) {
    throw new Error(`API Error: ${response.status}`);
  }
  return response.json();
}

export async function apiPut(endpoint: string, data: any) {
  const headers = await getAuthHeaders();
  const response = await fetch(`${API_URL}/api${endpoint}`, {
    method: 'PUT',
    headers,
    body: JSON.stringify(data),
    credentials: 'include',
  });
  if (!response.ok) {
    throw new Error(`API Error: ${response.status}`);
  }
  return response.json();
}

export async function apiDelete(endpoint: string) {
  const headers = await getAuthHeaders();
  const response = await fetch(`${API_URL}/api${endpoint}`, {
    method: 'DELETE',
    headers,
    credentials: 'include',
  });
  if (!response.ok) {
    throw new Error(`API Error: ${response.status}`);
  }
  return response.json();
}
