<?php
// ============================================================
// api/upload_store_media.php
// Faz upload de foto ou vídeo curto para os itens da Store
// ============================================================

header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: POST, OPTIONS');
header('Content-Type: application/json; charset=utf-8');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit;
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode(['status' => 'error', 'message' => 'Método não permitido.']);
    exit;
}

if (!isset($_FILES['file']) || $_FILES['file']['error'] !== UPLOAD_ERR_OK) {
    $errCode = $_FILES['file']['error'] ?? -1;
    http_response_code(400);
    echo json_encode(['status' => 'error', 'message' => 'Nenhum arquivo válido enviado (código ' . $errCode . ').']);
    exit;
}

$file = $_FILES['file'];
$maxBytes = 50 * 1024 * 1024; // 50 MB
if ($file['size'] <= 0 || $file['size'] > $maxBytes) {
    http_response_code(400);
    echo json_encode(['status' => 'error', 'message' => 'Arquivo excede o limite de 50 MB ou está vazio.']);
    exit;
}

$origName = $file['name'] ?? 'media';
$ext = strtolower(pathinfo($origName, PATHINFO_EXTENSION));

$imageExts = ['jpg', 'jpeg', 'png', 'webp', 'gif', 'avif'];
$videoExts = ['mp4', 'webm', 'mov', 'm4v', 'ogg'];

if (in_array($ext, $imageExts, true)) {
    $mediaType = 'image';
} elseif (in_array($ext, $videoExts, true)) {
    $mediaType = 'video';
} else {
    http_response_code(400);
    echo json_encode(['status' => 'error', 'message' => 'Formato não suportado. Use JPG, PNG, WEBP, GIF, MP4, WebM ou MOV.']);
    exit;
}

$slugRaw = $_POST['product_id'] ?? 'item';
$slug = preg_replace('/[^a-zA-Z0-9_-]/', '_', $slugRaw);
if (!$slug) {
    $slug = 'item';
}

$uploadDir = __DIR__ . '/../uploads/store';
if (!is_dir($uploadDir)) {
    if (!@mkdir($uploadDir, 0755, true) && !is_dir($uploadDir)) {
        http_response_code(500);
        echo json_encode(['status' => 'error', 'message' => 'Não foi possível criar o diretório de uploads.']);
        exit;
    }
}

try {
    $rand = bin2hex(random_bytes(4));
} catch (Exception $e) {
    $rand = substr(md5(uniqid('', true)), 0, 8);
}

$fileName = $slug . '_' . time() . '_' . $rand . '.' . $ext;
$destPath = $uploadDir . '/' . $fileName;

if (!move_uploaded_file($file['tmp_name'], $destPath)) {
    http_response_code(500);
    echo json_encode(['status' => 'error', 'message' => 'Falha ao salvar o arquivo no servidor.']);
    exit;
}

echo json_encode([
    'status' => 'success',
    'url' => 'uploads/store/' . $fileName,
    'mediaType' => $mediaType
]);
