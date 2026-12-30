package com.janaseva.document;

import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.net.Socket;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/**
 * Phase 5: Lightweight ClamAV clamd INSTREAM client.
 * Disabled by default (CLAMAV_ENABLED=false) for 512 MiB Render Free compatibility;
 * fails closed (UNAVAILABLE) when disabled or unreachable.
 */
@Component
public class ClamAvClient {
    private final boolean enabled;
    private final String host;
    private final int port;

    public ClamAvClient(
            @Value("${CLAMAV_ENABLED:false}") boolean enabled,
            @Value("${CLAMAV_HOST:localhost}") String host,
            @Value("${CLAMAV_PORT:3310}") int port) {
        this.enabled = enabled;
        this.host = host;
        this.port = port;
    }

    public DocumentService.ScanStatus scan(byte[] content) {
        if (!enabled || content == null) {
            return DocumentService.ScanStatus.UNAVAILABLE;
        }
        try (Socket socket = new Socket()) {
            socket.connect(new InetSocketAddress(host, port), 2000);
            socket.setSoTimeout(5000);
            OutputStream out = socket.getOutputStream();
            out.write("zINSTREAM\0".getBytes(StandardCharsets.US_ASCII));
            int offset = 0;
            while (offset < content.length) {
                int chunkLen = Math.min(8192, content.length - offset);
                out.write(ByteBuffer.allocate(4).putInt(chunkLen).array());
                out.write(content, offset, chunkLen);
                offset += chunkLen;
            }
            out.write(new byte[] {0, 0, 0, 0});
            out.flush();

            InputStream in = socket.getInputStream();
            String reply = new String(in.readAllBytes(), StandardCharsets.UTF_8).trim();
            if (reply.endsWith("OK")) {
                return DocumentService.ScanStatus.CLEAN;
            }
            if (reply.contains("FOUND")) {
                return DocumentService.ScanStatus.INFECTED;
            }
            return DocumentService.ScanStatus.UNAVAILABLE;
        } catch (IOException ex) {
            return DocumentService.ScanStatus.UNAVAILABLE;
        }
    }
}
